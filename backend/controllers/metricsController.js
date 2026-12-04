const {
  getPipelineMetrics
} = require("../services/metricsService");

const getMetrics = async (req, res) => {
  try {
    const metrics = await getPipelineMetrics();

    return res.status(200).json({
      success: true,
      message: "Pipeline metrics fetched successfully",
      data: metrics
    });

  } catch (error) {
    console.error(
      "Metrics Controller Error:",
      error.message
    );

    return res.status(500).json({
      success: false,
      message: "Failed to fetch pipeline metrics",
      error: error.message
    });
  }
};

module.exports = {
  getMetrics
};