// SPDX-License-Identifier: GPL-3.0-or-later
// © 2025 SIU_Sirocco – Phát hành theo GPL-3.0
// This file is part of Eco-Track.
// Eco-Track is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License.
// Eco-Track is distributed WITHOUT ANY WARRANTY; see LICENSE for details.
// See LICENSE in the project root for full license text.
const Account = require('../../models/account.model');
const { verifyPassword, upgradePassword } = require('../../helpers/password');

// [GET] /admin/auth/login
module.exports.login = (req, res) => {
    // Nếu đã đăng nhập, redirect về dashboard
    if (req.session.adminUser) {
        return res.redirect(req.app.locals.prefixAdmin + '/dashboard');
    }
    
    res.render('admin/pages/auth/login', {
        title: 'Đăng nhập Admin'
    });
};

// [POST] /admin/auth/login
module.exports.loginPost = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validate input
        if (!email || !password) {
            req.flash('error', 'Vui lòng nhập đầy đủ email và mật khẩu!');
            return res.redirect(req.app.locals.prefixAdmin + '/auth/login');
        }

        // Tìm account
        const account = await Account.findOne({
            email: email,
            deleted: false
        }).lean();

        if (!account) {
            req.flash('error', 'Email không tồn tại!');
            return res.redirect(req.app.locals.prefixAdmin + '/auth/login');
        }

        // Kiểm tra mật khẩu
        if (!(await verifyPassword(password, account.password))) {
            req.flash('error', 'Mật khẩu không đúng!');
            return res.redirect(req.app.locals.prefixAdmin + '/auth/login');
        }

        // Kiểm tra trạng thái
        if (account.status !== 'active') {
            req.flash('error', 'Tài khoản đã bị khóa!');
            return res.redirect(req.app.locals.prefixAdmin + '/auth/login');
        }

        if (!(await upgradePassword(Account, account, password))) {
            req.flash('error', 'Thông tin đăng nhập vừa thay đổi.');
            return res.redirect(req.app.locals.prefixAdmin + '/auth/login');
        }
        // Lưu vào session
        req.session.adminUser = {
            _id: account._id,
            fullName: account.fullName,
            email: account.email,
            role: account.role,
            token: account.token
        };

        req.flash('success', 'Đăng nhập thành công!');
        return res.redirect(req.app.locals.prefixAdmin + '/dashboard');

    } catch (error) {
        console.error('Admin login error:', error);
        req.flash('error', 'Có lỗi xảy ra, vui lòng thử lại!');
        return res.redirect(req.app.locals.prefixAdmin + '/auth/login');
    }
};

// [GET] /admin/auth/logout
module.exports.logout = (req, res) => {
    req.session.destroy(() => {
        res.redirect(req.app.locals.prefixAdmin + '/auth/login');
    });
};