export type TwinAnswer = { title: string; body: string };

export function answerFor(question: string): TwinAnswer {
  const q = question.toLowerCase();
  const has = (...words: string[]) => words.some((word) => q.includes(word));

  if (has("food", "dining", "dinner", "restaurant")) {
    return {
      title: "Food spend this month",
      body: "Food & Dining is 32% of this month’s ₹1,32,000 expenses, about ₹42,240. Food expenses are up by 18% compared to last month, mostly from dining out.",
    };
  }
  if (has("salary", "delayed", "delay")) {
    return {
      title: "Salary delayed 30 days",
      body: "That’s a What-If Lab scenario. A 30-day salary delay is tested against your current twin so you can see the runway impact before you commit. The result stays labeled as a simulation.",
    };
  }
  if (has("job loss", "lose my job", "lost my job")) {
    return {
      title: "Job loss (3 months)",
      body: "Job loss for 3 months is one of the What-If Lab scenarios. It compares the change with your current plan and shows runway after, labeled as a simulation.",
    };
  }
  if (has("medical", "50,000", "50000")) {
    return {
      title: "Medical emergency ₹50,000",
      body: "A ₹50,000 medical emergency is a What-If Lab scenario. It’s run against your current twin so the runway impact is visible before you spend.",
    };
  }
  if (has("lakh", "goal")) {
    return {
      title: "₹5 lakh goal in 1 year",
      body: "The ₹5 lakh goal is on the household twin. Forecast and What-If Lab use the same live figures — savings rate 28.4%, expenses ₹1,32,000 — so the plan isn’t a separate set of numbers.",
    };
  }
  if (has("saving", "3 month", "three month", "28.4")) {
    return {
      title: "Savings in 3 months",
      body: "Your savings rate is 28.4%. The forecast looks ahead 30, 60, and 90 days, shows financial runway and emergency coverage, and calls out shortage dates early. Assumptions stay visible.",
    };
  }
  if (has("runway", "forecast", "cash flow", "shortage", "90 day", "liquidity")) {
    return {
      title: "Cash flow forecast",
      body: "LiquidityOS projects 30, 60, and 90 day cash flow from your income and expenses. It shows financial runway, emergency coverage, and shortage dates, with the assumptions left visible.",
    };
  }
  if (has("net worth", "12,50", "1250000")) {
    return {
      title: "Net worth",
      body: "Net worth on the November snapshot is ₹12,50,000, up 8.2%. It’s the same overview figure used across the dashboard.",
    };
  }
  if (has("income", "1,85", "185000")) {
    return {
      title: "Total income",
      body: "Total income this month is ₹1,85,000, up 12.5%. Expenses are ₹1,32,000, which leaves the 28.4% savings rate.",
    };
  }
  if (has("shopping")) {
    return {
      title: "Shopping",
      body: "Shopping is 28% of this month’s ₹1,32,000 expenses. Food & Dining is the larger share, at 32%.",
    };
  }
  if (has("transport", "cab", "fuel")) {
    return {
      title: "Transport",
      body: "Transport is 18% of this month’s ₹1,32,000 expenses. Food & Dining is 32% and Shopping is 28%.",
    };
  }
  if (has("password", "upi pin", "otp", "cvv")) {
    return {
      title: "What FinTwin stores",
      body: "FinTwin never asks for bank passwords, UPI PINs, OTPs, or CVVs.",
    };
  }
  if (has("household", "family", "private")) {
    return {
      title: "Household",
      body: "Priya, Arjun, and Amal share one household twin. Private accounts stay private unless you share them, and household totals exclude those ledgers by default.",
    };
  }
  if (has("expense", "spent", "spend", "1,32", "132000")) {
    return {
      title: "Total expenses",
      body: "Total expenses this month are ₹1,32,000. Food & Dining is 32%, Shopping 28%, and Transport 18%. Food expenses are up 18% from last month, mostly from dining out.",
    };
  }
  return {
    title: "From your November twin",
    body: "Ask about the same figures on this page: food spend (32% of ₹1,32,000, up 18%), the 28.4% savings rate, 30/60/90 day runway, a 30-day salary delay, or the ₹5 lakh goal.",
  };
}
