
const express = require("express");
const mongoose = require("mongoose");
const Delivery = require("../models/Delivery");
const {
  deliverToDestination
} = require("../services/downstreamDeliveryService");

const router = express.Router();

// GET /api/downstream/deliveries
router.get("/deliveries", async (req, res) => {
  try {
    const { status, destination, page = 1, limit = 20 } = req.query;

    const filter = {};

    if (status) filter.status = status;
    if (destination) filter.destinationName = destination;

    const pageNumber = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 20));

    const [deliveries, total] = await Promise.all([
      Delivery.find(filter)
        .sort({ createdAt: -1 })
        .skip((pageNumber - 1) * pageSize)
        .limit(pageSize)
        .select("-payload -headers"),

      Delivery.countDocuments(filter)
    ]);

    res.json({
      success: true,
      total,
      page: pageNumber,
      pages: Math.ceil(total / pageSize),
      deliveries
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// GET /api/downstream/stats
router.get("/stats", async (req, res) => {
  try {
    const stats = await Delivery.aggregate([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 }
        }
      }
    ]);

    const summary = {
      pending: 0,
      delivered: 0,
      failed: 0,
      dead: 0
    };

    stats.forEach((item) => {
      summary[item._id] = item.count;
    });

    res.json({
      success: true,
      summary
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

// POST /api/downstream/deliveries/:id/retry
router.post("/deliveries/:id/retry", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery ID"
      });
    }

    const delivery = await Delivery.findById(req.params.id);

    if (!delivery) {
      return res.status(404).json({
        success: false,
        message: "Delivery not found"
      });
    }

    if (delivery.status === "delivered") {
      return res.status(409).json({
        success: false,
        message: "Delivery is already successful"
      });
    }

    if (delivery.status === "dead") {
      return res.status(409).json({
        success: false,
        message: "Maximum attempts reached; manual replay is not enabled"
      });
    }

    delivery.status = "pending";
    delivery.nextAttemptAt = new Date();

    await delivery.save();

    res.json({
      success: true,
      message: "Delivery queued for retry",
      deliveryId: delivery._id
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
});

module.exports = router;
