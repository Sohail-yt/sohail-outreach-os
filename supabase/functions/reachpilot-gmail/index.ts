import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const GOOGLE_CLIENT_ID = Deno.env.get("GOOGLE_OAUTH_CLIENT_ID") || "";
const GOOGLE_CLIENT_SECRET = Deno.env.get("GOOGLE_OAUTH_CLIENT_SECRET") || "";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-reachpilot-cron, x-client-info, x-supabase-api-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(status: number, data: Record<string, unknown>) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function rest(path: string, init: RequestInit = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const raw = await response.text();
  const data = raw ? (() => { try { return JSON.parse(raw); } catch { return raw; } })() : null;
  if (!response.ok) throw new Error(typeof data === "string" ? data : data?.message || data?.details || `Database request failed (${response.status}).`);
  return data;
}

async function rpc(name: string, args: Record<string, unknown> = {}) {
  return await rest(`rpc/${name}`, { method: "POST", body: JSON.stringify(args) });
}

async function getUser(request: Request) {
  const authorization = request.headers.get("authorization") || "";
  if (!authorization.startsWith("Bearer ")) return null;
  const response = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: authorization },
  });
  if (!response.ok) return null;
  return await response.json();
}

function base64UrlUtf8(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

async function refreshGoogleToken(userId: string) {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
    throw new Error("Google OAuth client ID and secret must be added to Supabase Edge Function secrets before automatic follow-ups can run.");
  }
  const refreshToken = await rpc("reachpilot_get_gmail_refresh_token", { p_user_id: userId });
  if (!refreshToken) throw new Error("Gmail refresh permission is missing. Reconnect Google and approve Gmail send access.");
  const form = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    client_secret: GOOGLE_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token) throw new Error(data.error_description || data.error || "Google could not refresh the Gmail connection. Reconnect Gmail and try again.");
  return data.access_token as string;
}

async function sendGmail(accessToken:string,from:string,to:string,subject:string,body:string,threadId?:string,inReplyTo?:string,references?:string) {
  if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(to))throw Error("The recipient email address is not valid.");
  const headers=[`From: ${from}`,`To: ${to}`,`Subject: ${(subject||"").replace(/[\\r\\n]+/g," ")}`];
  if(inReplyTo)headers.push(`In-Reply-To: ${inReplyTo}`);
  if(references)headers.push(`References: ${references}`);
  headers.push("MIME-Version: 1.0","Content-Type: text/plain; charset=UTF-8","Content-Transfer-Encoding: 8bit","");
  const response=await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send",{method:"POST",headers:{Authorization:`Bearer ${accessToken}`,"Content-Type":"application/json"},body:JSON.stringify({raw:base64UrlUtf8(headers.concat(body||"").join("\\r\\n")),...(threadId?{threadId}:{})})});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data?.error?.message||`Gmail send failed (${response.status}).`);return data;
}
async function getOriginalReplyHeaders(accessToken:string,messageId:string){
  if(!messageId)return {messageId:"",references:""};
  const response=await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}?format=metadata&metadataHeaders=Message-ID&metadataHeaders=References&metadataHeaders=In-Reply-To`,{headers:{Authorization:`Bearer ${accessToken}`}});
  const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(data?.error?.message||"Could not read original Gmail message headers.");
  const headers=Array.isArray(data.payload?.headers)?data.payload.headers:[],get=(n:string)=>String(headers.find((h:Record<string,unknown>)=>String(h.name||"").toLowerCase()===n.toLowerCase())?.value||"");
  const messageIdHeader=get("Message-ID"),references=[get("References"),get("In-Reply-To"),messageIdHeader].filter(Boolean).join(" ");
  return {messageId:messageIdHeader,references};
}

async function updateContact(userId: string, contactId: string, sequenceNo: number, sentAt: string, nextDueAt?: string) {
  const rows = await rest(`reachpilot_collections?user_id=eq.${encodeURIComponent(userId)}&collection=eq.contacts&select=payload`);
  const contacts = Array.isArray(rows?.[0]?.payload) ? rows[0].payload : [];
  const payload = contacts.map((contact: Record<string, unknown>) => {
    if (contact.id !== contactId) return contact;
    return { ...contact, status: "Sent", followUpCount: Math.max(Number(contact.followUpCount || 0), sequenceNo), followUpStatus: sequenceNo >= 4 ? "Completed" : "Pending", followUpSentAt: sentAt, followUpDueAt: nextDueAt || null };
  });
  if (!rows?.length) throw new Error("The contact was not found in your saved workspace.");
  await rest(`reachpilot_collections?user_id=eq.${encodeURIComponent(userId)}&collection=eq.contacts`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ payload, updated_at: sentAt }) });
}

async function updateJob(userId: string, contactId: string, sequenceNo: number, status: string, sentAt?: string, errorMessage?: string) {
  await rest(`reachpilot_scheduled_emails?user_id=eq.${encodeURIComponent(userId)}&contact_id=eq.${encodeURIComponent(contactId)}&email_kind=eq.follow_up&sequence_no=eq.${sequenceNo}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ status, ...(sentAt ? { sent_at: sentAt } : {}), ...(errorMessage ? { last_error: errorMessage.slice(0, 1000) } : {}) }) });
}

async function runDueJobs() {
  if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) return { processed: 0, blocked: true, message: "Google OAuth client credentials are not configured for the sender." };
  const jobs = await rpc("reachpilot_claim_due_emails", { batch_size: 25 });
  let sent = 0;
  let failed = 0;
  for (const job of Array.isArray(jobs) ? jobs : []) {
    let gmailDelivered = false;
    const sequenceNo = Number(job.sequence_no || 1);
    try {
      const accessToken = await refreshGoogleToken(job.user_id);
      const rows = await rest(`reachpilot_collections?user_id=eq.${encodeURIComponent(job.user_id)}&collection=eq.contacts&select=payload`);
      const account = await rest(`reachpilot_gmail_connections?user_id=eq.${encodeURIComponent(job.user_id)}&select=gmail_email`);
      const contacts = Array.isArray(rows?.[0]?.payload) ? rows[0].payload : [];
      const contact = contacts.find((item: Record<string, unknown>) => item.id === job.contact_id);
      if (!contact || contact.status !== "Sent" || contact.followUpStatus === "Replied" || contact.followUpStatus === "Cancelled" || Number(contact.followUpCount || 0) >= sequenceNo) {
        await updateJob(job.user_id, job.contact_id, sequenceNo, "cancelled", new Date().toISOString(), "Contact state changed or this sequence was already sent.");
        continue;
      }
      await sendGmail(accessToken, account?.[0]?.gmail_email || "", job.to_email, job.subject, job.body, job.thread_id || undefined, job.reply_to_message_id || undefined, job.references_header || undefined);
      gmailDelivered = true;
      const sentAt = new Date().toISOString();
      await updateJob(job.user_id, job.contact_id, sequenceNo, "sent", sentAt);
      const later = await rest(`reachpilot_scheduled_emails?user_id=eq.${encodeURIComponent(job.user_id)}&contact_id=eq.${encodeURIComponent(job.contact_id)}&email_kind=eq.follow_up&sequence_no=eq.${sequenceNo + 1}&status=eq.pending&select=due_at`);
      await updateContact(job.user_id, job.contact_id, sequenceNo, sentAt, later?.[0]?.due_at);
      sent += 1;
    } catch (error) {
      if (!gmailDelivered) {
        await updateJob(job.user_id, job.contact_id, sequenceNo, "failed", undefined, error instanceof Error ? error.message : "Send failed");
        failed += 1;
      } else {
        console.error("Email delivered, but sequence bookkeeping needs reconciliation:", error);
        sent += 1;
      }
    }
  }
  return { processed: sent + failed, sent, failed };
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return reply(405, { error: "Use POST for Gmail actions." });
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) return reply(500, { error: "ReachPilot server configuration is incomplete." });

  let input: Record<string, unknown>;
  try { input = await request.json(); } catch { return reply(400, { error: "Request body must be JSON." }); }

  if (input.action === "run_due") {
    const received = request.headers.get("x-reachpilot-cron") || "";
    if (!received) return reply(401, { error: "Scheduled worker authentication failed." });
    const expected = await rpc("reachpilot_get_cron_token");
    if (!expected || received !== expected) return reply(401, { error: "Scheduled worker authentication failed." });
    try { return reply(200, await runDueJobs()); }
    catch (error) { return reply(500, { error: error instanceof Error ? error.message : "Scheduled follow-up run failed." }); }
  }

  const user = await getUser(request);
  if (!user?.id || !user?.email) return reply(401, { error: "Sign in to ReachPilot before using Gmail." });

  if (input.action === "status") {
    try {
      const rows = await rest(`reachpilot_gmail_connections?user_id=eq.${encodeURIComponent(user.id)}&select=gmail_email,vault_secret_id`);
      const connection = rows?.[0];
      return reply(200, {
        connected: Boolean(connection?.gmail_email && connection?.vault_secret_id),
        email: connection?.gmail_email || null,
      });
    } catch (error) {
      return reply(500, { error: error instanceof Error ? error.message : "Could not check the Gmail connection." });
    }
  }

  if (input.action === "connect") {
    const refreshToken = String(input.providerRefreshToken || "");
    if (!refreshToken) return reply(400, { error: "Google did not provide a refresh token. Reconnect with Gmail send access and consent." });
    try {
      await rpc("reachpilot_store_gmail_token", {
        p_user_id: user.id,
        p_gmail_email: user.email,
        p_refresh_token: refreshToken,
        p_scopes: ["https://www.googleapis.com/auth/gmail.send"],
      });
      return reply(200, { connected: true, email: user.email });
    } catch (error) { return reply(500, { error: error instanceof Error ? error.message : "Could not save the Gmail connection." }); }
  }

  if (input.action === "schedule_follow_up") {
    const contactId = String(input.contactId || "");
    const applicationId = String(input.applicationId || "");
    const to = String(input.to || "");
    const drafts = Array.isArray(input.drafts) ? input.drafts as Array<Record<string, unknown>> : [];
    const intervalMinutes = Math.max(5, Math.min(57600, Number(input.intervalMinutes || 5)));
    if (!contactId || !applicationId || !to || drafts.length !== 4 || drafts.some(d => !String(d.subject || "").trim() || !String(d.body || "").trim())) return reply(400, { error: "Contact details and all four follow-up drafts are required." });
    try {
      const sentAt = String(input.sentAt || new Date().toISOString());
      const base = new Date(sentAt).getTime();
      const existing = await rest(`reachpilot_scheduled_emails?user_id=eq.${encodeURIComponent(user.id)}&contact_id=eq.${encodeURIComponent(contactId)}&email_kind=eq.follow_up&select=id,sequence_no,status,thread_id,reply_to_message_id,references_header`);
      const contactRows = await rest(`reachpilot_collections?user_id=eq.${encodeURIComponent(user.id)}&collection=eq.contacts&select=payload`);
      const savedContacts = Array.isArray(contactRows?.[0]?.payload) ? contactRows[0].payload : [];
      const savedContact = savedContacts.find((item: Record<string, unknown>) => item.id === contactId);
      const alreadySentCount = Math.max(0, ...(existing || []).filter((item: Record<string, unknown>) => item.status === "sent").map((item: Record<string, unknown>) => Number(item.sequence_no || 0)));
      const sentCount = Math.max(0, Math.min(4, Math.max(Number(savedContact?.followUpCount || 0), alreadySentCount)));
      const schedulingBase = Math.max(Date.now(), base);
      const rows = drafts.map((draft, index) => ({ user_id: user.id, contact_id: contactId, application_id: applicationId, email_kind: "follow_up", sequence_no: index + 1, to_email: to, subject: String(draft.subject).trim(), body: String(draft.body).trim(), thread_id: savedContact?.gmailThreadId || null, reply_to_message_id: savedContact?.gmailMessageId || null, references_header: savedContact?.gmailReferences || null, due_at: new Date(schedulingBase + intervalMinutes * 60000 * Math.max(1, index + 1 - sentCount)).toISOString(), status: "pending", attempt_count: 0, last_error: null, sent_at: null }));
      for (const row of rows) {
        const prior = (existing || []).find((item: Record<string, unknown>) => Number(item.sequence_no) === row.sequence_no);
        if (prior?.status === "sent" || prior?.status === "sending" || prior?.status === "cancelled") continue;
        if (prior?.id) await rest(`reachpilot_scheduled_emails?id=eq.${encodeURIComponent(String(prior.id))}`, { method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ subject: row.subject, body: row.body, to_email: row.to_email, thread_id: row.thread_id, reply_to_message_id: row.reply_to_message_id, references_header: row.references_header, status: "pending", attempt_count: 0, last_error: null }) });
        else await rest("reachpilot_scheduled_emails", { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(row) });
      }
      await updateContact(user.id, contactId, sentCount, sentAt, rows[sentCount]?.due_at);
      return reply(200, { scheduled: true, followUps: 4, dueAt: rows[0].due_at, intervalMinutes });
    } catch (error) { return reply(500, { error: error instanceof Error ? error.message : "Could not schedule the follow-ups." }); }
  }

  if (input.action === "send_initial" || input.action === "send_follow_up") {
    const contactId = String(input.contactId || "");
    const applicationId = String(input.applicationId || "");
    const to = String(input.to || "");
    const subject = String(input.subject || "");
    const body = String(input.body || "");
    const isFollowUp = input.action === "send_follow_up";
    const initialDrafts = Array.isArray(input.followUps) ? input.followUps as Array<Record<string, unknown>> : [];
    if (!contactId || !to || !subject || !body || (!isFollowUp && !applicationId)) return reply(400, { error: "The contact, recipient, subject, and message are required." });
    if (!isFollowUp && (initialDrafts.length !== 4 || initialDrafts.some(d => !String(d.subject || "").trim() || !String(d.body || "").trim()))) return reply(400, { error: "Four complete follow-up drafts are required before sending the initial email." });
    try {
      const accessToken = String(input.providerAccessToken || "") || await refreshGoogleToken(user.id);
      const priorRows = isFollowUp ? await rest(`reachpilot_scheduled_emails?user_id=eq.${encodeURIComponent(user.id)}&contact_id=eq.${encodeURIComponent(contactId)}&email_kind=eq.follow_up&sequence_no=eq.1&select=thread_id,reply_to_message_id,references_header`) : [];
      const prior = priorRows?.[0] || {};
      const sent = await sendGmail(accessToken, user.email, to, subject, body, prior.thread_id || undefined, prior.reply_to_message_id || undefined, prior.references_header || undefined);
      const sentAt = new Date().toISOString();
      if (isFollowUp) {
        const sequenceNo = Math.max(1, Math.min(4, Number(input.sequenceNo || 1)));
        await updateJob(user.id, contactId, sequenceNo, "sent", sentAt);
        const nextRows = await rest(`reachpilot_scheduled_emails?user_id=eq.${encodeURIComponent(user.id)}&contact_id=eq.${encodeURIComponent(contactId)}&email_kind=eq.follow_up&sequence_no=eq.${sequenceNo + 1}&status=eq.pending&select=due_at`);
        await updateContact(user.id, contactId, sequenceNo, sentAt, nextRows?.[0]?.due_at);
      } else {
        const intervalMinutes = Math.max(5, Math.min(57600, Number(input.followUpIntervalMinutes || 5)));
        const drafts = initialDrafts;
        const replyHeaders = await getOriginalReplyHeaders(accessToken, String(sent.id || "")).catch((error) => { console.error("Gmail message metadata unavailable after successful initial delivery:", error); return { messageId: "", references: "" }; });
        const rows = drafts.map((draft, index) => ({ user_id: user.id, contact_id: contactId, application_id: applicationId, email_kind: "follow_up", sequence_no: index + 1, to_email: to, subject: "Re: " + String(draft.subject || subject).replace(/^(?:re:\\s*)+/i, ""), body: String(draft.body || ""), thread_id: sent.threadId || null, reply_to_message_id: replyHeaders.messageId || null, references_header: replyHeaders.references || replyHeaders.messageId || null, due_at: new Date(Date.now() + intervalMinutes * 60000 * (index + 1)).toISOString(), status: "pending", attempt_count: 0, last_error: null, sent_at: null }));
        await updateContact(user.id, contactId, 0, sentAt, rows[0].due_at);
        await rest("reachpilot_scheduled_emails?on_conflict=user_id,contact_id,email_kind,sequence_no", { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(rows) });
      }
      return reply(200, { sent: true, sentAt, followUpScheduled: !isFollowUp, followUpDueAt: isFollowUp ? null : new Date(Date.now() + 5 * 60 * 1000).toISOString(), followUpsScheduled: isFollowUp ? 0 : 4, threadId: sent.threadId || null, messageId: sent.id || null });
    } catch (error) {
      return reply(502, { error: error instanceof Error ? error.message : "Gmail could not send this message." });
    }
  }

  return reply(400, { error: "Unknown Gmail action." });
});
