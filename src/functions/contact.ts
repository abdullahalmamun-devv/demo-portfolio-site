import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name"),
  email: z.string().trim().email("Please provide a valid business email address"),
  projectType: z.string().trim().min(1, "Please select an engagement type"),
  message: z
    .string()
    .trim()
    .min(10, "Please share a brief overview of your inquiry (min 10 characters)"),
});

export type ContactFormValues = z.infer<typeof contactSchema>;

export const newsletterSchema = z.object({
  email: z.string().trim().email("Please provide a valid email address"),
});

export type NewsletterFormValues = z.infer<typeof newsletterSchema>;

export type DeliveryResult = { ok: true } | { ok: false; error: string };

const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char] ?? char);
}

async function sendWeb3Forms(accessKey: string, payload: Record<string, string>): Promise<boolean> {
  const response = await fetch("https://api.web3forms.com/submit", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      access_key: accessKey,
      ...payload,
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const body = (await response.json().catch(() => null)) as {
    success?: boolean;
    message?: string;
  } | null;

  if (!response.ok || !body?.success) {
    console.error(
      `[contact] Web3Forms delivery failed (status ${response.status}): ${body?.message ?? "unknown error"}`,
    );
    return false;
  }

  return true;
}

async function sendTelegram(botToken: string, chatId: string, text: string): Promise<boolean> {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: "HTML",
    }),
    signal: AbortSignal.timeout(10_000),
  });

  const body = (await response.json().catch(() => null)) as {
    ok?: boolean;
    description?: string;
  } | null;

  if (!response.ok || !body?.ok) {
    console.error(
      `[contact] Telegram delivery failed (status ${response.status}): ${body?.description ?? "unknown error"}`,
    );
    return false;
  }

  return true;
}

export const submitContactForm = createServerFn({ method: "POST" })
  .validator(contactSchema)
  .handler(async ({ data }): Promise<DeliveryResult> => {
    const web3FormsKey = (
      process.env.WEB3FORMS_ACCESS_KEY ||
      process.env.VITE_WEB3FORMS_ACCESS_KEY ||
      ""
    ).trim();
    const botToken = (
      process.env.TELEGRAM_BOT_TOKEN ||
      process.env.VITE_TELEGRAM_BOT_TOKEN ||
      ""
    ).trim();
    const chatId = (process.env.TELEGRAM_CHAT_ID || process.env.VITE_TELEGRAM_CHAT_ID || "").trim();

    const hasWeb3Forms = Boolean(web3FormsKey);
    const hasTelegram = Boolean(botToken && chatId);

    if (!hasWeb3Forms && !hasTelegram) {
      return {
        ok: false as const,
        error: "Contact relay is not configured. Please email hello@iamabdullah.dev directly.",
      };
    }

    const now = new Date();
    const fullTimestamp = now.toLocaleString("en-US", {
      timeZone: "Asia/Dhaka",
      dateStyle: "full",
      timeStyle: "medium",
    });
    const compactTimestamp = now.toLocaleString("en-US", {
      timeZone: "Asia/Dhaka",
      dateStyle: "medium",
      timeStyle: "short",
    });

    const deliveries: Array<Promise<boolean>> = [];

    if (hasWeb3Forms) {
      deliveries.push(
        sendWeb3Forms(web3FormsKey, {
          from_name: "Portfolio Contact - iamabdullah.dev",
          subject: `New Inquiry: ${data.name} [${data.projectType}]`,
          "Client Name / Organization": data.name,
          "Business Email": data.email,
          "Nature of Inquiry": data.projectType,
          "Inquiry Scope & Details": data.message,
          "Channel / Source": "Direct Line (iamabdullah.dev/contact)",
          "Submission Time": `${fullTimestamp} (Asia/Dhaka)`,
        }),
      );
    }

    if (hasTelegram) {
      const telegramText = [
        "<b>NEW CLIENT INQUIRY</b>",
        "",
        `<b>Client:</b> ${escapeHtml(data.name)}`,
        `<b>Email:</b> ${escapeHtml(data.email)}`,
        `<b>Inquiry:</b> ${escapeHtml(data.projectType)}`,
        `<b>Time:</b> ${escapeHtml(compactTimestamp)} (UTC+6)`,
        "",
        "<b>Message:</b>",
        `<i>${escapeHtml(data.message)}</i>`,
        "",
        "-----------------------------------",
        `<b>Reply directly:</b> ${escapeHtml(data.email)}`,
        "<b>Channel:</b> iamabdullah.dev/contact",
      ].join("\n");

      deliveries.push(sendTelegram(botToken, chatId, telegramText));
    }

    const results = await Promise.allSettled(deliveries);
    let anySucceeded = false;

    for (const result of results) {
      if (result.status === "fulfilled" && result.value) {
        anySucceeded = true;
      } else if (result.status === "rejected") {
        const reason = result.reason instanceof Error ? result.reason.message : "unknown error";
        console.error(`[contact] Delivery channel error: ${reason}`);
      }
    }

    if (anySucceeded) {
      return { ok: true as const };
    }

    return {
      ok: false as const,
      error: "Delivery failed. Please email hello@iamabdullah.dev directly.",
    };
  });

export const subscribeNewsletter = createServerFn({ method: "POST" })
  .validator(newsletterSchema)
  .handler(async ({ data }): Promise<DeliveryResult> => {
    const web3FormsKey = (
      process.env.WEB3FORMS_ACCESS_KEY ||
      process.env.VITE_WEB3FORMS_ACCESS_KEY ||
      ""
    ).trim();
    const botToken = (
      process.env.TELEGRAM_BOT_TOKEN ||
      process.env.VITE_TELEGRAM_BOT_TOKEN ||
      ""
    ).trim();
    const chatId = (process.env.TELEGRAM_CHAT_ID || process.env.VITE_TELEGRAM_CHAT_ID || "").trim();

    const hasWeb3Forms = Boolean(web3FormsKey);
    const hasTelegram = Boolean(botToken && chatId);

    if (!hasWeb3Forms && !hasTelegram) {
      return {
        ok: false as const,
        error:
          "Subscription relay is not configured right now. Please email hello@iamabdullah.dev.",
      };
    }

    const now = new Date();
    const compactTimestamp = now.toLocaleString("en-US", {
      timeZone: "Asia/Dhaka",
      dateStyle: "medium",
      timeStyle: "short",
    });

    const deliveries: Array<Promise<boolean>> = [];

    if (hasWeb3Forms) {
      deliveries.push(
        sendWeb3Forms(web3FormsKey, {
          from_name: "Engineering Notes Subscription - iamabdullah.dev",
          subject: `New Newsletter Subscriber: ${data.email}`,
          "Subscriber Email": data.email,
          "Channel / Source": "Blog Newsletter (iamabdullah.dev)",
          "Submission Time": `${compactTimestamp} (Asia/Dhaka)`,
        }),
      );
    }

    if (hasTelegram) {
      const telegramText = [
        "<b>NEW NEWSLETTER SUBSCRIBER</b>",
        "",
        `<b>Email:</b> ${escapeHtml(data.email)}`,
        `<b>Time:</b> ${escapeHtml(compactTimestamp)} (UTC+6)`,
        "<b>Channel:</b> iamabdullah.dev/blog",
      ].join("\n");

      deliveries.push(sendTelegram(botToken, chatId, telegramText));
    }

    const results = await Promise.allSettled(deliveries);
    let anySucceeded = false;

    for (const result of results) {
      if (result.status === "fulfilled" && result.value) {
        anySucceeded = true;
      } else if (result.status === "rejected") {
        const reason = result.reason instanceof Error ? result.reason.message : "unknown error";
        console.error(`[newsletter] Delivery channel error: ${reason}`);
      }
    }

    if (anySucceeded) {
      return { ok: true as const };
    }

    return {
      ok: false as const,
      error: "Subscription failed. Please try again or email hello@iamabdullah.dev.",
    };
  });
