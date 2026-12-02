import { TicketCategory, TicketPriority, TicketType } from "./db";

export interface AiCategorizationResult {
  category: TicketCategory;
  priority: TicketPriority;
  suggestedType: TicketType;
  explanation: string;
  source: "openai" | "keyword-engine";
  matchedKeywords: string[];
}

const CATEGORY_KEYWORDS: Record<TicketCategory, string[]> = {
  Network: [
    "wifi",
    "wi-fi",
    "wireless",
    "internet",
    "network",
    "ethernet",
    "switch",
    "router",
    "dns",
    "ip address",
    "latency",
    "packet",
    "disconnect",
    "connection",
    "offline",
    "firewall",
    "bandwidth",
  ],
  Access: [
    "password",
    "login",
    "log in",
    "locked",
    "lockout",
    "mfa",
    "2fa",
    "sso",
    "permission",
    "access",
    "account",
    "onboarding",
    "vpn",
    "credentials",
    "role",
    "unlock",
    "auth",
    "badge",
  ],
  Hardware: [
    "laptop",
    "macbook",
    "dell",
    "thinkpad",
    "monitor",
    "screen",
    "display",
    "keyboard",
    "mouse",
    "printer",
    "laserjet",
    "dock",
    "charger",
    "charging",
    "battery",
    "usb",
    "cable",
    "headset",
    "webcam",
    "broken",
    "jam",
    "jamming",
    "overheating",
    "ipad",
    "phone",
  ],
  Software: [
    "software",
    "license",
    "seat",
    "install",
    "update",
    "upgrade",
    "crash",
    "bug",
    "error",
    "adobe",
    "photoshop",
    "slack",
    "zoom",
    "microsoft",
    "office",
    "excel",
    "word",
    "teams",
    "jetbrains",
    "figma",
    "app",
    "application",
    "browser",
    "chrome",
  ],
};

const HIGH_PRIORITY_KEYWORDS = [
  "urgent",
  "critical",
  "down",
  "outage",
  "locked out",
  "cannot connect",
  "can't connect",
  "cant connect",
  "blocked",
  "broken",
  "emergency",
  "everyone",
  "entire floor",
  "security",
  "smoke",
  "dead",
  "immediately",
  "asap",
  "unable to work",
];

const LOW_PRIORITY_KEYWORDS = [
  "routine",
  "whenever",
  "minor",
  "question",
  "future",
  "next month",
  "upgrade",
  "cosmetic",
  "nice to have",
  "low",
];

const SERVICE_REQUEST_KEYWORDS = [
  "request",
  "need access",
  "please grant",
  "new hire",
  "onboarding",
  "install",
  "license",
  "seat",
  "upgrade",
  "provision",
  "order",
];

export function categorizeWithKeywords(
  title: string,
  description: string
): AiCategorizationResult {
  const combined = `${title} ${description}`.toLowerCase();

  let bestCategory: TicketCategory = "Software";
  let maxScore = 0;
  const matchedByCategory: Record<TicketCategory, string[]> = {
    Hardware: [],
    Software: [],
    Network: [],
    Access: [],
  };

  (Object.keys(CATEGORY_KEYWORDS) as TicketCategory[]).forEach((cat) => {
    const keywords = CATEGORY_KEYWORDS[cat];
    for (const kw of keywords) {
      if (combined.includes(kw)) {
        matchedByCategory[cat].push(kw);
      }
    }
    if (matchedByCategory[cat].length > maxScore) {
      maxScore = matchedByCategory[cat].length;
      bestCategory = cat;
    }
  });

  if (maxScore === 0) {
    bestCategory = "Hardware";
  }

  const matchedCategoryWords = matchedByCategory[bestCategory];

  let priority: TicketPriority = "Medium";
  const matchedPriorityWords: string[] = [];

  for (const kw of HIGH_PRIORITY_KEYWORDS) {
    if (combined.includes(kw)) {
      priority = "High";
      matchedPriorityWords.push(kw);
    }
  }

  if (priority !== "High") {
    for (const kw of LOW_PRIORITY_KEYWORDS) {
      if (combined.includes(kw)) {
        priority = "Low";
        matchedPriorityWords.push(kw);
      }
    }
  }

  let suggestedType: TicketType = "Incident";
  for (const kw of SERVICE_REQUEST_KEYWORDS) {
    if (combined.includes(kw)) {
      suggestedType = "Service Request";
      break;
    }
  }

  const categoryReason =
    matchedCategoryWords.length > 0
      ? `Detected ${bestCategory.toLowerCase()} keywords (${matchedCategoryWords
          .slice(0, 4)
          .map((w) => `'${w}'`)
          .join(", ")})`
      : `Defaulted to ${bestCategory} based on general equipment support context`;

  const priorityReason =
    priority === "High"
      ? `marked High priority due to urgency indicators (${matchedPriorityWords
          .slice(0, 2)
          .map((w) => `'${w}'`)
          .join(", ")})`
      : priority === "Low"
      ? `marked Low priority due to routine request terms (${matchedPriorityWords
          .slice(0, 2)
          .map((w) => `'${w}'`)
          .join(", ")})`
      : "assigned standard Medium priority for normal operational impact";

  return {
    category: bestCategory,
    priority,
    suggestedType,
    explanation: `${categoryReason}; ${priorityReason}.`,
    source: "keyword-engine",
    matchedKeywords: [...matchedCategoryWords, ...matchedPriorityWords],
  };
}

export async function categorizeTicketAI(
  title: string,
  description: string
): Promise<AiCategorizationResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (apiKey && apiKey.trim().length > 10) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.1,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'You are an IT Service Desk AI classifier. Given a ticket title and description, return JSON with keys: "category" ("Hardware" | "Software" | "Network" | "Access"), "priority" ("Low" | "Medium" | "High"), "suggestedType" ("Incident" | "Service Request"), "explanation" (1 short plain-English sentence), and "matchedKeywords" (array of up to 4 words).',
            },
            {
              role: "user",
              content: `Title: ${title}\nDescription: ${description}`,
            },
          ],
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}");
        const validCategories: TicketCategory[] = ["Hardware", "Software", "Network", "Access"];
        const validPriorities: TicketPriority[] = ["Low", "Medium", "High"];
        const validTypes: TicketType[] = ["Incident", "Service Request"];

        if (
          validCategories.includes(parsed.category) &&
          validPriorities.includes(parsed.priority)
        ) {
          return {
            category: parsed.category,
            priority: parsed.priority,
            suggestedType: validTypes.includes(parsed.suggestedType)
              ? parsed.suggestedType
              : "Incident",
            explanation: parsed.explanation || "Classified via OpenAI model.",
            source: "openai",
            matchedKeywords: Array.isArray(parsed.matchedKeywords)
              ? parsed.matchedKeywords
              : [],
          };
        }
      }
    } catch {
      // Fall back cleanly to keyword matching
    }
  }

  return categorizeWithKeywords(title, description);
}
