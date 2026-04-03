const Record = require("../models/Record");

exports.getSummary = async (req, res) => {
  try {
    const [totals] = await Record.aggregate([
      { $match: { isDeleted: { $ne: true } } },
      {
        $group: {
          _id: null,
          totalIncome: {
            $sum: { $cond: [{ $eq: ["$type", "income"] }, "$amount", 0] },
          },
          totalExpenses: {
            $sum: { $cond: [{ $eq: ["$type", "expense"] }, "$amount", 0] },
          },
          count: { $sum: 1 },
        },
      },
    ]);

    const summary = totals || { totalIncome: 0, totalExpenses: 0, count: 0 };
    summary.netBalance = summary.totalIncome - summary.totalExpenses;
    delete summary._id;

    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getCategoryTotals = async (req, res) => {
  try {
    const result = await Record.aggregate([
      { $match: { isDeleted: { $ne: true } } },
      {
        $group: {
          _id: { category: "$category", type: "$type" },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { total: -1 } },
    ]);

    const categories = result.map((r) => ({
      category: r._id.category,
      type: r._id.type,
      total: r.total,
      count: r.count,
    }));

    res.json(categories);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getMonthlyTrends = async (req, res) => {
  try {
    const result = await Record.aggregate([
      { $match: { isDeleted: { $ne: true } } },
      {
        $group: {
          _id: {
            year: { $year: "$date" },
            month: { $month: "$date" },
            type: "$type",
          },
          total: { $sum: "$amount" },
          count: { $sum: 1 },
        },
      },
      { $sort: { "_id.year": -1, "_id.month": -1 } },
    ]);

    const trends = result.map((r) => ({
      year: r._id.year,
      month: r._id.month,
      type: r._id.type,
      total: r.total,
      count: r.count,
    }));

    res.json(trends);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

exports.getRecentActivity = async (req, res) => {
  try {
    const records = await Record.find()
      .populate("createdBy", "name email")
      .sort({ createdAt: -1 })
      .limit(10);

    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};
