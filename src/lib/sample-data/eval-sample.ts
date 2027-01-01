import type { ThemeSentiment } from "@/lib/types";

export interface EvalTaggedItemInput {
  itemCode: string;
  text: string;
  expectedTheme: string;
  expectedSentiment: ThemeSentiment;
}

export const SAMPLE_EVAL_DATASET_NAME =
  "NovaPay 54-Item Golden Eval Set (DUMMY DATA)";

export const SAMPLE_EVAL_ITEMS: EvalTaggedItemInput[] = [
  { itemCode: "EV-01", text: "Payment stuck in pending state for 40 minutes at a kirana store.", expectedTheme: "Payment Reliability", expectedSentiment: "negative" },
  { itemCode: "EV-02", text: "पेमेंट फेल होने के बाद रिफंड आने में 3 दिन लग गए।", expectedTheme: "Payment Reliability", expectedSentiment: "negative" },
  { itemCode: "EV-03", text: "कभी-कभी एक ही पेमेंट दो बार कट जाता है जब इंटरनेट स्लो होता है।", expectedTheme: "Payment Reliability", expectedSentiment: "negative" },
  { itemCode: "EV-04", text: "Electricity bill fetch failed for BESCOM for two days straight.", expectedTheme: "Payment Reliability", expectedSentiment: "negative" },
  { itemCode: "EV-05", text: "Mera settlement kal subah se ruka hua hai, please check.", expectedTheme: "Payment Reliability", expectedSentiment: "negative" },
  { itemCode: "EV-06", text: "Credit card bill payment settled in 10 minutes, much faster than netbanking.", expectedTheme: "Payment Reliability", expectedSentiment: "positive" },
  { itemCode: "EV-07", text: "Bank balance check fails with server timeout every evening at 7 PM.", expectedTheme: "Payment Reliability", expectedSentiment: "negative" },
  { itemCode: "EV-08", text: "NEFT transfer status stayed blank for 2 hours after debit.", expectedTheme: "Payment Reliability", expectedSentiment: "negative" },

  { itemCode: "EV-09", text: "Bhai app bahut slow open hota hai jab network thoda weak ho.", expectedTheme: "App Performance", expectedSentiment: "negative" },
  { itemCode: "EV-10", text: "Battery drain is noticeably high when QR scanner stays active on Android 15.", expectedTheme: "App Performance", expectedSentiment: "negative" },
  { itemCode: "EV-11", text: "App crashes whenever I try to upload a QR image from gallery on Redmi Note 12.", expectedTheme: "App Performance", expectedSentiment: "negative" },
  { itemCode: "EV-12", text: "Biometric Face ID unlock broke after iOS update; keeps asking for PIN.", expectedTheme: "App Performance", expectedSentiment: "negative" },
  { itemCode: "EV-13", text: "App starts noticeably faster after v4.2 update, smooth scrolling.", expectedTheme: "App Performance", expectedSentiment: "positive" },
  { itemCode: "EV-14", text: "Cold start on budget 4GB RAM phones takes 7 seconds.", expectedTheme: "App Performance", expectedSentiment: "negative" },
  { itemCode: "EV-15", text: "Camera focus lags in low light while scanning small shop QR stickers.", expectedTheme: "App Performance", expectedSentiment: "negative" },

  { itemCode: "EV-16", text: "KYC verification failed three times even with a clear Aadhaar photo.", expectedTheme: "KYC & Onboarding", expectedSentiment: "negative" },
  { itemCode: "EV-17", text: "Mera phone number change ho gaya hai aur OTP purane number pe ja raha hai.", expectedTheme: "KYC & Onboarding", expectedSentiment: "negative" },
  { itemCode: "EV-18", text: "International NRI UPI onboarding is broken for US numbers.", expectedTheme: "KYC & Onboarding", expectedSentiment: "negative" },
  { itemCode: "EV-19", text: "बैंक अकाउंट लिंक करते समय बार-बार सिम कार्ड वेरिफिकेशन फेल हो जाता है।", expectedTheme: "KYC & Onboarding", expectedSentiment: "negative" },
  { itemCode: "EV-20", text: "UPI Number custom VPA setup bahut easy tha, 30 second mein ready ho gaya.", expectedTheme: "KYC & Onboarding", expectedSentiment: "positive" },
  { itemCode: "EV-21", text: "PAN card OCR misread my birth year twice during signup.", expectedTheme: "KYC & Onboarding", expectedSentiment: "negative" },
  { itemCode: "EV-22", text: "Video KYC agent connected in 20 seconds, smooth verification.", expectedTheme: "KYC & Onboarding", expectedSentiment: "positive" },

  { itemCode: "EV-23", text: "Support bot keeps looping the same 3 FAQs with no live agent option.", expectedTheme: "Customer Support", expectedSentiment: "negative" },
  { itemCode: "EV-24", text: "Customer care email bounced back and chat ticket got closed without fixing refund.", expectedTheme: "Customer Support", expectedSentiment: "negative" },
  { itemCode: "EV-25", text: "कस्टमर सपोर्ट से कोई सही जवाब नहीं मिला तीन दिन तक।", expectedTheme: "Customer Support", expectedSentiment: "negative" },
  { itemCode: "EV-26", text: "Live chat specialist reversed my wrong recharge within 15 minutes, helpful!", expectedTheme: "Customer Support", expectedSentiment: "positive" },
  { itemCode: "EV-27", text: "Phone helpline hold time exceeded 25 minutes on Monday morning.", expectedTheme: "Customer Support", expectedSentiment: "negative" },
  { itemCode: "EV-28", text: "In-app dispute ticket status page is clear and shows SLA timer.", expectedTheme: "Customer Support", expectedSentiment: "neutral" },

  { itemCode: "EV-29", text: "Need CSV/PDF export of monthly GST-ready merchant collections.", expectedTheme: "Merchant Tools", expectedSentiment: "neutral" },
  { itemCode: "EV-30", text: "Voice alert in Hindi when customer pays via QR code is super helpful for shop staff!", expectedTheme: "Merchant Tools", expectedSentiment: "positive" },
  { itemCode: "EV-31", text: "दुकान का साउंडबॉक्स बार-बार डिस्कनेक्ट हो जाता है।", expectedTheme: "Merchant Tools", expectedSentiment: "negative" },
  { itemCode: "EV-32", text: "Merchant settlement summary at 9 PM helps me tally daily cash register.", expectedTheme: "Merchant Tools", expectedSentiment: "positive" },
  { itemCode: "EV-33", text: "Need multi-staff login for my bakery counter so cashiers can verify payments.", expectedTheme: "Merchant Tools", expectedSentiment: "neutral" },
  { itemCode: "EV-34", text: "Instant settlement option should not charge extra 0.5% fee for small merchants.", expectedTheme: "Merchant Tools", expectedSentiment: "negative" },
  { itemCode: "EV-35", text: "QR standee replacement order arrived in 2 days, good packaging.", expectedTheme: "Merchant Tools", expectedSentiment: "positive" },

  { itemCode: "EV-36", text: "Cashback scratch cards always give useless coupons instead of wallet rewards.", expectedTheme: "Ads & Rewards", expectedSentiment: "negative" },
  { itemCode: "EV-37", text: "नए यूज़र्स के लिए इतने सारे लोन और इंश्योरेंस बैनर हटाओ।", expectedTheme: "Ads & Rewards", expectedSentiment: "negative" },
  { itemCode: "EV-38", text: "App UI clean hai par home screen pe loan ads bahut irritating lagte hain.", expectedTheme: "Ads & Rewards", expectedSentiment: "mixed" },
  { itemCode: "EV-39", text: "Referral bonus promised ₹100 after first payment, par 2 week baad bhi pending hai.", expectedTheme: "Ads & Rewards", expectedSentiment: "negative" },
  { itemCode: "EV-40", text: "Reminder notification spam for credit score check is excessive.", expectedTheme: "Ads & Rewards", expectedSentiment: "negative" },
  { itemCode: "EV-41", text: "Got ₹25 instant cashback on metro pass recharge, nice surprise.", expectedTheme: "Ads & Rewards", expectedSentiment: "positive" },

  { itemCode: "EV-42", text: "UPI QR scan opens in under a second now, super smooth at metro stations.", expectedTheme: "QR & UPI Lite", expectedSentiment: "positive" },
  { itemCode: "EV-43", text: "UPI Lite wallet top-up works great for small chai rides without PIN.", expectedTheme: "QR & UPI Lite", expectedSentiment: "positive" },
  { itemCode: "EV-44", text: "Widget on iOS lock screen to open scanner directly is a lifesaver.", expectedTheme: "QR & UPI Lite", expectedSentiment: "positive" },
  { itemCode: "EV-45", text: "Wrong UPI ID warning pop-up saved me from sending ₹4,500 to unverified contact.", expectedTheme: "QR & UPI Lite", expectedSentiment: "positive" },
  { itemCode: "EV-46", text: "Flashlight toggle inside QR scanner works reliably in dark cabs.", expectedTheme: "QR & UPI Lite", expectedSentiment: "positive" },
  { itemCode: "EV-47", text: "UPI Lite balance limit of ₹2,000 is okay for daily commutes.", expectedTheme: "QR & UPI Lite", expectedSentiment: "neutral" },

  { itemCode: "EV-48", text: "Auto-categorizing Zomato and Uber in monthly expense tab saves 2 hours.", expectedTheme: "Expense Tracking", expectedSentiment: "positive" },
  { itemCode: "EV-49", text: "Budget alerts only trigger AFTER I overspend. Warn me at 80% instead!", expectedTheme: "Expense Tracking", expectedSentiment: "neutral" },
  { itemCode: "EV-50", text: "Love the shared flatmate ledger, please let us attach bill photos.", expectedTheme: "Expense Tracking", expectedSentiment: "positive" },
  { itemCode: "EV-51", text: "Instant receipt PDF with UPI Ref ID makes reimbursing travel effortless.", expectedTheme: "Expense Tracking", expectedSentiment: "positive" },
  { itemCode: "EV-52", text: "Please allow custom expense tags like Tax Deductible.", expectedTheme: "Expense Tracking", expectedSentiment: "neutral" },
  { itemCode: "EV-53", text: "Transaction history search does not find payments by merchant nickname.", expectedTheme: "Expense Tracking", expectedSentiment: "negative" },
  { itemCode: "EV-54", text: "Spending insights weekly digest helped me cancel unused OTT subscriptions.", expectedTheme: "Expense Tracking", expectedSentiment: "positive" },
];

export function sampleEvalItemsToCsv(): string {
  const headers = ["item_code", "text", "expected_theme", "expected_sentiment"];
  const escape = (v: string) =>
    /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  return [
    headers.join(","),
    ...SAMPLE_EVAL_ITEMS.map((item) =>
      [item.itemCode, item.text, item.expectedTheme, item.expectedSentiment]
        .map(escape)
        .join(",")
    ),
  ].join("\n");
}
