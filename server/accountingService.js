const supabase = require("./config/db");

const AccountingService = {

  async getAccounts() {
    const { data, error } = await supabase
      .from("accounts")
      .select("*")
      .order("id", { ascending: true });
    if (error) throw error;
    return data;
  },

  async createAccount(name, type) {
    const { data, error } = await supabase
      .from("accounts")
      .insert([{ name, type }])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async getTransactions() {
    const { data, error } = await supabase
      .from("transactions")
      .select("*, accounts(name)")
      .order("date", { ascending: false });
    if (error) throw error;
    return data;
  },

  async addTransaction(accountId, amount, type, description, category) {
    const { data, error } = await supabase
      .from("transactions")
      .insert([{ account_id: accountId, amount, type, description, category }])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async getWithdrawals(month, city) {
    let query = supabase
      .from("withdrawals")
      .select("*")
      .order("date", { ascending: false });

    if (month) query = query.like("date", `${month}%`);
    if (city && city !== "all") query = query.eq("city", city);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async addWithdrawal(desc, amount, date, adminName, city) {
    const { data, error } = await supabase
      .from("withdrawals")
      .insert([{ desc, amount, date, admin_name: adminName, city }])
      .select()
      .single();
    if (error) throw error;
    return data;
  },

  async getSalaries(month, city) {
    let query = supabase
      .from("salary_payments")
      .select("*")
      .order("date", { ascending: false });

    if (month) query = query.like("date", `${month}%`);
    if (city && city !== "all") query = query.eq("city", city);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async getBankReceipts(month, city) {
    let query = supabase
      .from("bank_receipts")
      .select("*")
      .order("date", { ascending: false });

    if (month) query = query.like("date", `${month}%`);
    if (city && city !== "all") query = query.eq("city", city);

    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  },

  async seedInitialData() {
    const defaultAccounts = [
      { name: "Main Operating Account", type: "checking" },
      { name: "Ad Spend Account", type: "checking" },
      { name: "Savings Reserve", type: "savings" }
    ];

    for (const account of defaultAccounts) {
      const { data: existing } = await supabase
        .from("accounts")
        .select("id")
        .ilike("name", account.name)
        .limit(1);

      if (!existing || existing.length === 0) {
        await supabase.from("accounts").insert([account]);
      }
    }

    return true;
  }
};

module.exports = AccountingService;