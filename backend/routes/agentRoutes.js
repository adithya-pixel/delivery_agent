const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const cloudinary = require('../utils/cloudinary');
const fs = require('fs');

const DeliveryAgent = require('../models/DeliveryAgent');
const Order = require('../models/Order');
const auth = require('../middleware/auth');

// ✅ Multer storage for saving file temporarily on disk
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/'); // 📁 Make sure this folder exists
  },
  filename: function (req, file, cb) {
    const uniqueName = Date.now() + '-' + file.originalname;
    cb(null, uniqueName);
  },
});
const upload = multer({ storage });

/* ----------------------------------------
    ✅ Delivery Agent Routes
---------------------------------------- */

// 🔐 Login Route
router.post('/login', async (req, res) => {
  const { agentId, password } = req.body;

  try {
    const agent = await DeliveryAgent.findOne({ agentId });
    if (!agent) {
      return res.status(401).json({ message: 'Agent ID not found' });
    }

    const isMatch = await bcrypt.compare(password, agent.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    const token = jwt.sign(
      { id: agent._id, role: 'deliveryAgent' },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(200).json({
      message: 'Login successful',
      token,
      agent: {
        agentId: agent.agentId,
        name: agent.name,
        availability: agent.availability,
        vehicleType: agent.vehicleType
      }
    });

  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Server error' });
  }
});

// 📦 Get assigned orders
router.get('/orders', auth, async (req, res) => {
  try {
    const agentId = req.user.id;
    const orders = await Order.find({ assignedAgent: agentId });
    res.status(200).json(orders);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch orders' });
  }
});

// 🔁 Update delivery status
router.put('/update-status/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { agentStatus } = req.body;

    const order = await Order.findById(id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    order.agentStatus = agentStatus;
    await order.save();

    res.status(200).json({ message: 'Order status updated', order });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update status' });
  }
});

// 📤 Upload delivery proof with image and optional note
router.post('/orders/:orderId/proof', auth, upload.single('proof'), async (req, res) => {
  try {
    const { note } = req.body;
    const { file } = req;
    const orderId = req.params.orderId;

    if (!file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    // ✅ Upload to Cloudinary
    const result = await cloudinary.uploader.upload(file.path, {
      folder: 'delivery_proofs',
    });

    // ✅ Delete temp file after upload
    fs.unlinkSync(file.path);

    // ✅ Update order details
    const order = await Order.findById(orderId);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    order.deliveryProofImage = result.secure_url;
    order.customerConfirmationNote = note || '';
    order.agentStatus = 'Delivered Successful';
    order.orderStatus = 'Delivered Successful';
    order.deliveredAt = new Date();

    await order.save();

    res.status(200).json({ message: '✅ Proof uploaded successfully', order });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ message: '❌ Failed to upload proof. Please try again.' });
  }
});

module.exports = router;
