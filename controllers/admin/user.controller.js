// SPDX-License-Identifier: GPL-3.0-or-later
// © 2025 SIU_Sirocco – Phát hành theo GPL-3.0
// This file is part of Eco-Track.
// Eco-Track is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License.
// Eco-Track is distributed WITHOUT ANY WARRANTY; see LICENSE for details.
// See LICENSE in the project root for full license text.
const User = require('../../models/user.model');
const { hashPassword } = require('../../helpers/password');

async function index(req, res) {
  try {
    res.render('admin/pages/user/index', {
      title: 'Quản lý người dùng',
    });
  } catch (err) {
    res.status(500).send('User page render error');
  }
}

async function getList(req, res) {
  try {
    const users = await User.find({}, '-password -token -tokenUser -apiKey').lean().exec();
    res.json({ success: true, users });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
}

async function create(req, res) {
  try {
    const { username, email, password, role } = req.body;
    
    if (!username || !email || !password) {
      return res.json({ success: false, message: 'Username, email và password bắt buộc' });
    }

    const existUser = await User.findOne({ $or: [{ email }, { username }] });
    if (existUser) {
      return res.json({ success: false, message: 'Email hoặc username đã tồn tại' });
    }

    const user = new User({ 
      username, 
      email, 
      password: await hashPassword(password),
      role: role || 'user'
    });
    await user.save();
    
    res.json({ success: true, message: 'Tạo user thành công', id: user._id });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
}

async function resetPassword(req, res) {
  try {
    const { id } = req.params;
    const temporaryPassword = require('node:crypto').randomBytes(24).toString('base64url');
    
    const user = await User.findByIdAndUpdate(
      id,
      { password: await hashPassword(temporaryPassword) },
      { new: true }
    ).lean().exec();

    if (!user) {
      return res.json({ success: false, message: 'User không tồn tại' });
    }

    res.set('Cache-Control', 'no-store').json({ success: true, message: 'Đã đặt mật khẩu mới', temporaryPassword });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
}

async function remove(req, res) {
  try {
    const { id } = req.params;
    
    const user = await User.findByIdAndRemove(id).lean().exec();
    if (!user) {
      return res.json({ success: false, message: 'User không tồn tại' });
    }

    res.json({ success: true, message: 'Xóa user thành công' });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
}

module.exports = {
  index,
  getList,
  create,
  resetPassword,
  remove
};
