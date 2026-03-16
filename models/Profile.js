const mongoose = require('mongoose');

const ProfileSchema = new mongoose.Schema({
  income: {
    type: Number,
    required: true,
    default: 0
  },
  currency: {
    type: String,
    required: true,
    default: 'USD'
  },
  allocations: [{
    category: String,
    amount: Number
  }]
});

module.exports = mongoose.model('Profile', ProfileSchema);
