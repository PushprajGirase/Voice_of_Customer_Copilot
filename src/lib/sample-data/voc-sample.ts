import type { ProjectInput, RawFeedbackRow } from "@/lib/types";

export const SAMPLE_DATASET_LABEL =
  "NovaPay UPI & Expense App — Sample Feedback (DUMMY DATA)";

export const SAMPLE_PROJECT_DEFAULTS: ProjectInput = {
  company: "NovaPay Fintech (Dummy Data)",
  product: "NovaPay UPI & Smart Expense Tracker",
  industry: "Consumer Fintech / Payments",
  businessGoal:
    "Increase Day-30 retention by 18% and cut payment failure support tickets in half by Q3.",
  targetUsers:
    "Young professionals, college students, and SMB merchants across Tier-1 and Tier-2 Indian cities.",
  competitors: "PhonePe, Google Pay, Paytm, CRED",
  marketNotes:
    "NPCI UPI Lite adoption is growing rapidly; merchants want instant settlement alerts and bilingual voice confirmations.",
};

/**
 * 44 rows of realistic dummy customer feedback in English, Hinglish, and Hindi.
 * Intentionally includes 3 duplicates and 6 PII occurrences (emails & phone numbers)
 * so the Phase 1 cleaning pipeline visibly demonstrates deduplication and PII masking.
 */
export const SAMPLE_FEEDBACK_ROWS: RawFeedbackRow[] = [
  {
    feedback_text:
      "UPI QR scan opens in under a second now after the latest update, super smooth at crowded metro stations.",
    date: "2026-11-02",
    rating: 5,
    source: "Play Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Payment stuck in pending state for 40 minutes at a kirana store. Money debited from HDFC but merchant didn't get confirmation. Contact me at rahul.sharma@example.com or +91 98765 43210.",
    date: "2026-11-03",
    rating: 1,
    source: "Support Ticket",
    user_segment: "New User",
  },
  {
    feedback_text:
      "Bhai app bahut slow open hota hai jab network thoda weak ho, UPI PIN screen 8 second tak freeze rehti hai.",
    date: "2026-11-03",
    rating: 2,
    source: "Play Store",
    user_segment: "College Student",
  },
  {
    feedback_text:
      "पेमेंट फेल होने के बाद रिफंड आने में 3 दिन लग गए, कस्टमर सपोर्ट से कोई सही जवाब नहीं मिला।",
    date: "2026-11-04",
    rating: 1,
    source: "Play Store",
    user_segment: "SMB Merchant",
  },
  {
    feedback_text:
      "Auto-categorizing Zomato, Uber, and electricity bills in the monthly expense tab saves me at least 2 hours every weekend.",
    date: "2026-11-04",
    rating: 5,
    source: "App Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Need CSV/PDF export of monthly GST-ready merchant collections. Right now I have to screenshot every day.",
    date: "2026-11-05",
    rating: 3,
    source: "In-App Survey",
    user_segment: "SMB Merchant",
  },
  {
    feedback_text:
      "Split bill feature with college friends is awesome, lekin reminder notification spam bahut zyada hai.",
    date: "2026-11-05",
    rating: 4,
    source: "Play Store",
    user_segment: "College Student",
  },
  {
    feedback_text:
      "KYC verification failed three times even with a clear Aadhaar photo. Please call me back on 9811223344.",
    date: "2026-11-06",
    rating: 1,
    source: "Support Ticket",
    user_segment: "New User",
  },
  {
    feedback_text:
      "Voice alert in Hindi when customer pays via QR code is super helpful for my shop staff!",
    date: "2026-11-06",
    rating: 5,
    source: "In-App Survey",
    user_segment: "SMB Merchant",
  },
  {
    feedback_text:
      "ऐप का डार्क मोड और खर्च चार्ट बहुत अच्छा है, लेकिन बैंक बैलेंस चेक करने में कभी-कभी एरर आता है।",
    date: "2026-11-07",
    rating: 4,
    source: "Play Store",
    user_segment: "Power User",
  },
  // Intentional duplicate #1
  {
    feedback_text:
      "UPI QR scan opens in under a second now after the latest update, super smooth at crowded metro stations.",
    date: "2026-11-07",
    rating: 5,
    source: "Play Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Cashback scratch cards always give useless 50% off coupons on unknown brands instead of real wallet rewards.",
    date: "2026-11-08",
    rating: 2,
    source: "Twitter/X",
    user_segment: "College Student",
  },
  {
    feedback_text:
      "Biometric Face ID unlock broke after iOS update; keeps asking for 6-digit PIN every single time.",
    date: "2026-11-08",
    rating: 2,
    source: "App Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Sir mera settlement kal subah se ruka hua hai, please check merchant ID M-4491 and reply to priya.verma@acme.in.",
    date: "2026-11-09",
    rating: 1,
    source: "Support Ticket",
    user_segment: "SMB Merchant",
  },
  {
    feedback_text:
      "UPI Lite wallet top-up works great for small chai and auto rides under ₹200 without entering PIN.",
    date: "2026-11-09",
    rating: 5,
    source: "Play Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Budget alerts only trigger AFTER I overspend my category limit. Warn me at 80% instead!",
    date: "2026-11-10",
    rating: 3,
    source: "In-App Survey",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "नए यूज़र्स के लिए होम स्क्रीन काफी कन्फ्यूजिंग है, इतने सारे लोन और इंश्योरेंस बैनर हटाओ।",
    date: "2026-11-10",
    rating: 2,
    source: "Play Store",
    user_segment: "New User",
  },
  {
    feedback_text:
      "Support bot keeps looping the same 3 FAQs and there is no clear option to reach a live agent for urgent fraud flags.",
    date: "2026-11-11",
    rating: 1,
    source: "Twitter/X",
    user_segment: "New User",
  },
  {
    feedback_text:
      "Credit card bill payment settled in 10 minutes, much faster than my bank's own netbanking portal.",
    date: "2026-11-11",
    rating: 5,
    source: "App Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Mera phone number change ho gaya hai aur OTP purane number +91-9988776655 pe ja raha hai, login nahi ho raha.",
    date: "2026-11-12",
    rating: 1,
    source: "Support Ticket",
    user_segment: "New User",
  },
  {
    feedback_text:
      "Recurring SIP and rent autopay dashboard is clean, easy to pause a mandate in two taps.",
    date: "2026-11-12",
    rating: 5,
    source: "App Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Battery drain is noticeably high when QR scanner stays active in the background on Android 15.",
    date: "2026-11-13",
    rating: 2,
    source: "Play Store",
    user_segment: "College Student",
  },
  {
    feedback_text:
      "दुकान का साउंडबॉक्स बार-बार डिस्कनेक्ट हो जाता है और पेमेंट की आवाज़ देर से आती है।",
    date: "2026-11-13",
    rating: 2,
    source: "Support Ticket",
    user_segment: "SMB Merchant",
  },
  {
    feedback_text:
      "Love the shared flatmate ledger! Would be 5 stars if we could attach grocery bill photos to each split.",
    date: "2026-11-14",
    rating: 4,
    source: "In-App Survey",
    user_segment: "College Student",
  },
  // Intentional duplicate #2
  {
    feedback_text:
      "Cashback scratch cards always give useless 50% off coupons on unknown brands instead of real wallet rewards.",
    date: "2026-11-14",
    rating: 2,
    source: "Twitter/X",
    user_segment: "College Student",
  },
  {
    feedback_text:
      "International NRI UPI onboarding is broken for US numbers like +1 (415) 555-0199 — SMS verification never arrives.",
    date: "2026-11-15",
    rating: 1,
    source: "Support Ticket",
    user_segment: "New User",
  },
  {
    feedback_text:
      "App UI clean hai par home screen pe loan ads bahut irritating lagte hain jab bas ₹50 pay karna ho.",
    date: "2026-11-15",
    rating: 3,
    source: "Play Store",
    user_segment: "College Student",
  },
  {
    feedback_text:
      "Instant receipt PDF with UPI Ref ID makes reimbursing client travel expenses effortless.",
    date: "2026-11-16",
    rating: 5,
    source: "App Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Electricity bill fetch failed for BESCOM for two days straight while Google Pay fetched it immediately.",
    date: "2026-11-16",
    rating: 2,
    source: "Twitter/X",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "बैंक अकाउंट लिंक करते समय बार-बार सिम कार्ड वेरिफिकेशन फेल हो जाता है।",
    date: "2026-11-17",
    rating: 1,
    source: "Play Store",
    user_segment: "New User",
  },
  {
    feedback_text:
      "Merchant settlement summary at 9 PM every night helps me tally daily cash register without errors.",
    date: "2026-11-17",
    rating: 5,
    source: "In-App Survey",
    user_segment: "SMB Merchant",
  },
  {
    feedback_text:
      "Please allow custom expense tags like 'Client Dinner' or 'Tax Deductible' instead of fixed categories only.",
    date: "2026-11-18",
    rating: 4,
    source: "In-App Survey",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Transaction history search doesn't find payments by merchant nickname, only exact legal bank name.",
    date: "2026-11-18",
    rating: 3,
    source: "App Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Customer care email support@novapay-help.test bounced back and chat ticket #8821 got closed without fixing my refund.",
    date: "2026-11-19",
    rating: 1,
    source: "Twitter/X",
    user_segment: "New User",
  },
  {
    feedback_text:
      "UPI Number / custom VPA setup bahut easy tha, 30 second mein ready ho gaya.",
    date: "2026-11-19",
    rating: 5,
    source: "Play Store",
    user_segment: "New User",
  },
  // Intentional duplicate #3
  {
    feedback_text:
      "UPI Lite wallet top-up works great for small chai and auto rides under ₹200 without entering PIN.",
    date: "2026-11-20",
    rating: 5,
    source: "Play Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Need multi-staff login for my bakery counter so cashiers can verify payments without seeing my main bank balance.",
    date: "2026-11-20",
    rating: 3,
    source: "In-App Survey",
    user_segment: "SMB Merchant",
  },
  {
    feedback_text:
      "कभी-कभी एक ही पेमेंट दो बार कट जाता है जब इंटरनेट स्लो होता है, ऐप में डबल-पे प्रोटेक्शन होना चाहिए।",
    date: "2026-11-21",
    rating: 1,
    source: "Support Ticket",
    user_segment: "College Student",
  },
  {
    feedback_text:
      "Widget on iOS lock screen to open scanner directly is a lifesaver during peak rush hour.",
    date: "2026-11-21",
    rating: 5,
    source: "App Store",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Referral bonus promised ₹100 after first payment, par 2 week baad bhi reward pending dikha raha hai.",
    date: "2026-11-22",
    rating: 2,
    source: "Play Store",
    user_segment: "College Student",
  },
  {
    feedback_text:
      "Spending insights weekly digest is accurate and helped me cancel two unused OTT subscriptions.",
    date: "2026-11-22",
    rating: 5,
    source: "In-App Survey",
    user_segment: "Power User",
  },
  {
    feedback_text:
      "Wrong UPI ID warning pop-up saved me from sending ₹4,500 to an unverified contact. Great safety UX!",
    date: "2026-11-23",
    rating: 5,
    source: "App Store",
    user_segment: "New User",
  },
  {
    feedback_text:
      "App crashes whenever I try to upload a QR image from my gallery on Redmi Note 12.",
    date: "2026-11-23",
    rating: 1,
    source: "Play Store",
    user_segment: "College Student",
  },
  {
    feedback_text:
      "Instant settlement option should not charge extra 0.5% fee for verified small merchants under ₹50k/month.",
    date: "2026-11-24",
    rating: 2,
    source: "In-App Survey",
    user_segment: "SMB Merchant",
  },
];

export function sampleRowsToCsv(): string {
  const headers = ["feedback_text", "date", "rating", "source", "user_segment"];
  const escapeCsv = (val: unknown) => {
    const str = String(val ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [
    headers.join(","),
    ...SAMPLE_FEEDBACK_ROWS.map((row) =>
      headers.map((h) => escapeCsv(row[h])).join(",")
    ),
  ];
  return lines.join("\n");
}
