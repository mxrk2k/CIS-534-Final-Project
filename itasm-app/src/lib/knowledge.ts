export interface KnowledgeArticle {
  id: string;
  title: string;
  body: string;
  contributor: string;
  createdAt: string;
}

export const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: "request-software",
    title: "How to request software",
    body: "Open New Ticket and choose Service Request, or use the Software install shortcut. Name the application and the work it is for. The ticket starts at Pending approval. A manager or IT Staff approves it, then IT assigns a license seat and notes the ticket. Follow it from Tickets.",
    contributor: "Mark D Souza",
    createdAt: "2026-11-03 10:18:00",
  },
  {
    id: "report-hardware",
    title: "How to report a hardware issue",
    body: "Choose Incident. Describe what failed, where the device is, and the asset tag if it is on the sticker. Hardware incidents skip approval and land in the open queue. If a screen shows an error code, put that code in the description.",
    contributor: "Mark D Souza",
    createdAt: "2026-11-07 14:42:00",
  },
  {
    id: "report-network",
    title: "How to report a network issue",
    body: "Choose Incident. Name the place, the network name, and what fails: no connection, drops, or a site that will not load. Network incidents skip approval and land in the open queue.",
    contributor: "Mark D Souza",
    createdAt: "2026-11-09 08:36:00",
  },
  {
    id: "change-approval",
    title: "How change requests are approved",
    body: "A Change starts at Pending approval. A manager approves an ordinary change. New laptop is the exception: the manager approves first, the status becomes Pending IT approval, and IT approves next. Each step is written in the activity stream, with a notice line.",
    contributor: "Mark D Souza",
    createdAt: "2026-11-12 09:05:00",
  },
  {
    id: "password-reset",
    title: "Password reset steps",
    body: "Submit a Service Request in the Access category and name the system that is locked. Do not put a password in the description. IT confirms the request, unlocks the account, and marks the ticket. The bell shows the approval and assignment notices for the people involved.",
    contributor: "Mark D Souza",
    createdAt: "2026-11-18 16:27:00",
  },
  {
    id: "vpn-access",
    title: "How to request VPN access",
    body: "Use the VPN access shortcut on New Ticket. It files a Service Request in Access at High priority and starts at Pending approval. After approval, IT grants the VPN group and assigns the ticket. The due time on the ticket is the SLA window.",
    contributor: "Mark D Souza",
    createdAt: "2026-11-24 11:51:00",
  },
];

const CATEGORY_ARTICLE: Record<string, string> = {
  hardware: "report-hardware",
  software: "request-software",
  network: "report-network",
};

function savedLabel(value: string | undefined): string {
  return (value || "").trim().toLowerCase();
}

/** Suggest articles from the category and type saved on the ticket. */
export function relatedArticles(ticket: {
  type: string;
  category: string;
  title: string;
  description: string;
}): KnowledgeArticle[] {
  const category = savedLabel(ticket.category);
  const type = savedLabel(ticket.type);
  const text = `${ticket.title || ""} ${ticket.description || ""}`.toLowerCase();
  const ids: string[] = [];
  if (type === "change") ids.push("change-approval");
  const categoryArticle = CATEGORY_ARTICLE[category];
  if (categoryArticle) ids.push(categoryArticle);
  const mentionsVpn = text.includes("vpn");
  const mentionsPassword =
    text.includes("password") || text.includes("locked") || text.includes("mfa");
  if (category === "access" || mentionsVpn || mentionsPassword) {
    if (mentionsVpn) ids.push("vpn-access");
    if (mentionsPassword) ids.push("password-reset");
    if (
      category === "access" &&
      !ids.includes("vpn-access") &&
      !ids.includes("password-reset")
    ) {
      ids.push("password-reset", "vpn-access");
    }
  }
  return [...new Set(ids)]
    .map((id) => KNOWLEDGE_ARTICLES.find((article) => article.id === id))
    .filter((article): article is KnowledgeArticle => Boolean(article));
}
