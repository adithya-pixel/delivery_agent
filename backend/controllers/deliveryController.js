const Order = require('../models/Order');
const User = require('../models/User');
const Address = require('../models/Address');
const cloudinary = require('../utils/cloudinary'); // ✅ import Cloudinary
const fs = require('fs');

// ✅ Get all orders assigned to the logged-in delivery agent
exports.getAssignedOrders = async (req, res) => {
  try {
    const agentId = req.user.id;
    const orders = await Order.find({ assignedAgent: agentId })
      .populate('user')
      .populate('addressId');
    res.status(200).json(orders);
  } catch (err) {
    console.error('❌ Error fetching orders:', err);
    res.status(500).json({ message: 'Failed to fetch assigned orders' });
  }
};

// ✅ Update delivery status & ETA
exports.updateAgentOrderStatus = async (req, res) => {
  const { status, orderStatus, eta } = req.body;
  const orderId = req.params.id;

  try {
    const order = await Order.findById(orderId);
    if (!order) return res.status(404).json({ message: "Order not found" });

    order.agentStatus = status;
    order.orderStatus = orderStatus || status;

    if (eta) {
      order.estimatedDeliveryTime = eta;
    }

    if (status === 'Ready for Pickup' && !order.orderAcceptedAt) {
      order.orderAcceptedAt = new Date();
    }

    if (status === 'Delivered Successful') {
      order.deliveredAt = new Date();
    }

    await order.save();
    res.status(200).json({ message: "Order status updated", order });
  } catch (err) {
    console.error('❌ Error updating status:', err);
    res.status(500).json({ message: "Error updating status" });
  }
};
exports.uploadDeliveryProof = async (req, res) => {
  const orderId = req.params.id;
  const { note } = req.body;
  const file = req.file;

  try {
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (!file || !file.path) {
      return res.status(400).json({ message: 'No image file uploaded' });
    }

    // ✅ Upload to Cloudinary
    const result = await cloudinary.uploader.upload(file.path, {
      folder: 'delivery_proofs',
    });

    // ✅ Save URL to order
    order.deliveryProofImage = result.secure_url;
    order.customerConfirmationNote = note || '';
    order.agentStatus = 'Delivered Successful';
    order.orderStatus = 'Delivered Successful';
    order.deliveredAt = new Date();

    await order.save();

    // ✅ Remove local file after upload
    fs.unlinkSync(file.path);

    res.status(200).json({ message: 'Proof uploaded successfully', order });
  } catch (err) {
    console.error('❌ Error uploading proof:', err);
    res.status(500).json({ message: 'Failed to upload proof' });
  }
};
