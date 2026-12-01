// SPDX-License-Identifier: GPL-3.0-or-later
// © 2025 SIU_Sirocco – Phát hành theo GPL-3.0
// This file is part of Eco-Track.
// Eco-Track is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License.
// Eco-Track is distributed WITHOUT ANY WARRANTY; see LICENSE for details.
// See LICENSE in the project root for full license text.
const Account = require('../../models/account.model');
const { hashPassword } = require('../../helpers/password');

async function index(req, res) {
  try {
    res.render('admin/pages/admins/index', {
      title: 'Quản lý Admin',
    });
  } catch (err) {
    res.status(500).send('Admin page render error');
  }
}

async function getList(req, res) {
  try {
    const admins = await Account.find({}, '-password -token -tokenUser -apiKey').lean().exec();
    res.json({ success: true, admins });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
}


async function create(req, res) {
  try {
    const { fullName, email, password, role } = req.body;
    
    if (!fullName || !email || !password) {
      return res.json({ success: false, message: 'Họ tên, email và password bắt buộc' });
    }

    if (password.length < 6) {
      return res.json({ success: false, message: 'Password phải có ít nhất 6 ký tự' });
    }

    const existAccount = await Account.findOne({ email });
    if (existAccount) {
      return res.json({ success: false, message: 'Email đã tồn tại' });
    }

    const account = new Account({ 
      fullName, 
      email, 
      password: await hashPassword(password),
      role: role || 'admin',
      status: 'active'
    });
    await account.save();
    
    res.json({ success: true, message: 'Tạo admin thành công', id: account._id });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
}

async function resetPassword(req, res) {
  try {
    const { id } = req.params;
    const temporaryPassword = require('node:crypto').randomBytes(24).toString('base64url');
    
    const account = await Account.findByIdAndUpdate(
      id,
      { password: await hashPassword(temporaryPassword) },
      { new: true }
    ).lean().exec();

    if (!account) {
      return res.json({ success: false, message: 'Admin không tồn tại' });
    }

    res.set('Cache-Control', 'no-store').json({ success: true, message: 'Đã đặt mật khẩu mới', temporaryPassword });
  } catch (err) {
    res.json({ success: false, message: err.message });
  }
}

async function remove(req, res) {
  try {
    const { id } = req.params;
    
    // Không cho xóa chính mình
    if (id === req.session.adminUser._id.toString()) {
      return res.json({ success: false, message: 'Không thể xóa tài khoản đang đăng nhập' });
    }

    const account = await Account.findByIdAndDelete(id).lean().exec();
    if (!account) {
      return res.json({ success: false, message: 'Admin không tồn tại' });
    }

    res.json({ success: true, message: 'Xóa admin thành công' });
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