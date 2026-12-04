// Toolkits listed under "Composio-managed OAuth available" on
// https://docs.composio.dev/toolkits/managed-auth (fetched 2026-12-04).
// Anything OAuth-capable not on this list is "bring your own OAuth app" there.
const MANAGED = `Aircall, Airtable, Apaleo, Asana, Attio, Basecamp, Bitbucket, Blackbaud, Boldsign, Box, Cal, Calendly, Canva, Capsule CRM, ClickUp, Confluence, Contentful, Crowdin, Dart, Daytona, Dialpad, Discord, Discord Bot, Dropbox, Dub, Dynamics 365, Eventbrite, Excel, Exist, Facebook, Fathom, Figma, Freeagent, FreshBooks, GitHub, GitLab, Gmail, Gong, Google Ads, Google AdSense, Google Analytics, Google BigQuery, Google Business Profile, Google Calendar, Google Classroom, Google Docs, Google Drive, Google Maps, Google Meet, Google Photos, Google Search Console, Google Sheets, Google Slides, Google Super, Google Tasks, Gorgias, Greenhouse, Gumroad, Harvest, HubSpot, Hugging Face, Instagram, Intercom, Jira, Kit, Linear, LinkedIn, Linkhut, Mailchimp, Meta Ads, Microsoft 365, Microsoft Bookings, Microsoft Fabric, Microsoft OneNote, Microsoft Planner, Microsoft Power Bi, Microsoft PowerPoint, Microsoft Teams, Microsoft To Do, Microsoft Word, Miro, Monday, Moneybird, Mural, NotebookLM, Notion, Omnisend, OneDrive, Outlook, PagerDuty, Pinterest, Pinterest Ads, Prisma, Productboard, Pushbullet, QuickBooks, Reddit, Reddit Ads, Resend, Roam, Salesforce, Sentry, Servicem8, SharePoint, Shippo, Slack, Slackbot, Splitwise, Square, Stack Exchange, Stripe, Supabase, Ticketmaster, Ticktick, TikTok Ads, Timely, Todoist, Trello, Twitch, Typeform, WakaTime, Webex, WhatsApp, Wrike, Yandex, YNAB, YouTube, Zendesk, Zeplin, Zoho, Zoho Bigin, Zoho Books, Zoho Desk, Zoho Inventory, Zoho Invoice, Zoho Mail, Zoho Sign, Zoho WorkDrive, Zoom`
  .split(",")
  .map((s) => s.trim());

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const MANAGED_SET = new Set(MANAGED.map(norm));
const ALIASES: Record<string, string> = { twitter: "x", x: "x", microsoftoutlook: "outlook", googlegmail: "gmail" };

export function composioManaged(appName: string): boolean {
  const n = norm(appName);
  return MANAGED_SET.has(ALIASES[n] ?? n);
}

export const COMPOSIO_DIRECTORY_URL = "https://docs.composio.dev/toolkits/managed-auth";
