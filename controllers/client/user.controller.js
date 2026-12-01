// SPDX-License-Identifier: GPL-3.0-or-later
// © 2025 SIU_Sirocco – Phát hành theo GPL-3.0
// This file is part of Eco-Track.
// Eco-Track is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License.
// Eco-Track is distributed WITHOUT ANY WARRANTY; see LICENSE for details.
// See LICENSE in the project root for full license text.
const User = require('../../models/user.model');
const Otp = require('../../models/otp.model');
const generate = require('../../helpers/generate');
const sendMailHelper = require('../../helpers/sendMail');
const { passport, googleOAuthEnabled } = require('../../config/passport');
const { hashPassword, verifyPassword, upgradePassword } = require('../../helpers/password');
// [GET] /login
module.exports.login = (req, res) => {
  res.render('client/pages/auth/login.pug', { title: 'Đăng nhập', googleOAuthEnabled });
}
// [GET] /register
module.exports.register = (req, res) => {
  res.render('client/pages/auth/register.pug', { title: 'Đăng ký', googleOAuthEnabled });
}

// [POST] /auth/register - Xác thực OTP và tạo tài khoản
module.exports.registerPost = async (req, res) => {
  try {
    const { fullName, email, password, confirmPassword, otp } = req.body;

    // Validate input
    if (!fullName || !email || !password || !confirmPassword || !otp) {
      req.flash('error', 'Vui lòng điền đầy đủ thông tin!');
      return res.redirect('/auth/register');
    }

    if (password !== confirmPassword) {
      req.flash('error', 'Mật khẩu xác nhận không khớp!');
      return res.redirect('/auth/register');
    }

    if (password.length < 6) {
      req.flash('error', 'Mật khẩu phải có ít nhất 6 ký tự!');
      return res.redirect('/auth/register');
    }

    // Xác thực OTP
    const otpDoc = await Otp.findOne({ email, otp }).lean();
    if (!otpDoc) {
      req.flash('error', 'Mã OTP không hợp lệ!');
      return res.redirect('/auth/register');
    }

    if (otpDoc.expiresAt < new Date()) {
      await Otp.deleteOne({ _id: otpDoc._id }).catch(() => {});
      req.flash('error', 'Mã OTP đã hết hạn!');
      return res.redirect('/auth/register');
    }

    // Kiểm tra email đã tồn tại (double-check)
    const existingUser = await User.findOne({ email, deleted: false });
    if (existingUser) {
      req.flash('error', 'Email đã được sử dụng!');
      return res.redirect('/auth/register');
    }

    // Tạo user mới
    const newUser = new User({
      fullName: fullName,
      email: email,
      password: await hashPassword(password)
    });

    await newUser.save();

    // Xóa OTP đã sử dụng
    await Otp.deleteOne({ _id: otpDoc._id }).catch(() => {});

    req.flash('success', 'Đăng ký tài khoản thành công! Vui lòng đăng nhập.');
    return res.redirect('/auth/login');

  } catch (error) {
    console.error('Register error:', error);
    req.flash('error', 'Có lỗi xảy ra, vui lòng thử lại!');
    return res.redirect('/auth/register');
  }
};

// [POST] /login
module.exports.loginPost = async (req, res) => {
  try {
    const { email, password, remember } = req.body;

    if (!email || !password) {
      req.flash('error', 'Vui lòng nhập email và mật khẩu!');
      return res.redirect(req.get('Referrer') || '/auth/login');
    }

    const user = await User.findOne({
      email: email,
      deleted: false
    }).lean();

    if (!user) {
      req.flash('error', 'Email không tồn tại hoặc đã bị khóa!');
      return res.redirect(req.get('Referrer') || '/auth/login');
    }

    if (!(await verifyPassword(password, user.password))) {
      req.flash('error', 'Mật khẩu không đúng!');
      return res.redirect(req.get('Referrer') || '/auth/login');
    }

    // (Tuỳ chọn) kiểm tra trạng thái nếu có trường status
    if (user.status && user.status !== 'active') {
      req.flash('error', 'Tài khoản chưa được kích hoạt!');
      return res.redirect(req.get('Referrer') || '/auth/login');
    }

        if (!(await upgradePassword(User, user, password))) {
            req.flash('error', 'Thông tin đăng nhập vừa thay đổi.');
            return res.redirect('/auth/login');
        }
    // Lưu thông tin cơ bản vào session
    req.session.user = {
      _id: user._id,
      fullName: user.fullName,
      email: user.email
    };

    // Remember -> kéo dài phiên
    if (remember === 'on') {
      req.session.cookie.maxAge = 7 * 24 * 60 * 60 * 1000; // 7 ngày
    }

    req.flash('success', 'Đăng nhập thành công!');
    return res.redirect('/'); // điều hướng sau đăng nhập

  } catch (error) {
    console.error('Login error:', error);
    req.flash('error', 'Có lỗi xảy ra, vui lòng thử lại!');
    return res.redirect(req.get('Referrer') || '/auth/login');
  }
}

// [GET] /logout
module.exports.logout = (req, res) => {
  req.session.destroy(() => {
    res.redirect('/auth/login');
  });
};
// [GET] /auth/settings
module.exports.settings = async (req, res) => {
  if (!req.session?.user?._id) {
    req.flash('error', 'Bạn cần đăng nhập!');
    return res.redirect('/auth/login');
  }
  try {
    const user = await User.findById(req.session.user._id)
      .select('fullName email apiKey googleId password') // Thêm googleId và password
      .lean();

    if (!user) {
      req.flash('error', 'Tài khoản không tồn tại!');
      return res.redirect('/auth/login');
    }
    
    // Render với dữ liệu mới nhất
    return res.render('client/pages/auth/settings.pug', {
      title: 'Cài đặt tài khoản',
      currentUser: user
    });
  } catch (err) {
    console.error('Settings error:', err.message);
    req.flash('error', 'Không tải được thông tin tài khoản!');
    return res.redirect('/');
  }
};

// [POST] /auth/settings/profile
module.exports.updateProfile = async (req, res) => {
  if (!req.session?.user?._id) {
    req.flash('error', 'Bạn cần đăng nhập!');
    return res.redirect('/auth/login');
  }
  try {
    const { fullName } = req.body;
    if (!fullName) {
      req.flash('error', 'Thiếu họ tên!');
      return res.redirect('/auth/settings');
    }

    const updated = await User.findByIdAndUpdate(
      req.session.user._id,
      { fullName },
      { new: true }
    ).lean();

    if (!updated) {
      req.flash('error', 'Không tìm thấy tài khoản!');
      return res.redirect('/auth/settings');
    }

    // Cập nhật lại session
    req.session.user.fullName = updated.fullName;

    req.flash('success', 'Cập nhật thông tin thành công!');
    return res.redirect('/auth/settings');
  } catch (e) {
    console.error('Update profile error:', e);
    req.flash('error', 'Có lỗi xảy ra khi cập nhật!');
    return res.redirect('/auth/settings');
  }
};

// [POST] /auth/settings/password
module.exports.updatePassword = async (req, res) => {
  if (!req.session?.user?._id) {
    req.flash('error', 'Bạn cần đăng nhập!');
    return res.redirect('/auth/login');
  }
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;
    
    const user = await User.findById(req.session.user._id).lean();
    if (!user) {
      req.flash('error', 'Không tìm thấy tài khoản!');
      return res.redirect('/auth/settings');
    }

    // Kiểm tra xem user có password chưa (Google user không có password)
    const hasPassword = user.password && user.password.length > 0;

    // Nếu đã có password, yêu cầu nhập password hiện tại
    if (hasPassword) {
      if (!currentPassword) {
        req.flash('error', 'Vui lòng nhập mật khẩu hiện tại!');
        return res.redirect('/auth/settings');
      }
      if (!(await verifyPassword(currentPassword, user.password))) {
        req.flash('error', 'Mật khẩu hiện tại không đúng!');
        return res.redirect('/auth/settings');
      }
    }

    // Validate mật khẩu mới
    if (!newPassword || !confirmPassword) {
      req.flash('error', 'Vui lòng nhập đầy đủ mật khẩu mới!');
      return res.redirect('/auth/settings');
    }
    if (newPassword !== confirmPassword) {
      req.flash('error', 'Xác nhận mật khẩu mới không khớp!');
      return res.redirect('/auth/settings');
    }
    if (newPassword.length < 6) {
      req.flash('error', 'Mật khẩu mới phải >= 6 ký tự!');
      return res.redirect('/auth/settings');
    }

    // Cập nhật mật khẩu và đổi authProvider về 'local' nếu cần
    const updateData = { password: await hashPassword(newPassword) };
    if (user.googleId && !hasPassword) {
      // User đăng nhập bằng Google và đang tạo password lần đầu
      updateData.authProvider = 'local'; // Cho phép dùng cả 2 phương thức
    }

    await User.findByIdAndUpdate(user._id, updateData);
    
    const successMsg = hasPassword 
      ? 'Đổi mật khẩu thành công!' 
      : 'Tạo mật khẩu thành công! Bạn có thể đăng nhập bằng email/password.';
    
    req.flash('success', successMsg);
    return res.redirect('/auth/settings');
  } catch (e) {
    console.error('Update password error:', e);
    req.flash('error', 'Có lỗi xảy ra khi đổi mật khẩu!');
    return res.redirect('/auth/settings');
  }
};

// [GET] /auth/forgot-password
module.exports.forgotPassword = (req, res) => {
  res.render('client/pages/auth/forgot-password.pug', { title: 'Quên mật khẩu' });
}

// [POST] /auth/forgot-password
module.exports.forgotPasswordPost = async (req, res) => {
  const isJson = req.is('application/json') || (req.headers['content-type'] || '').includes('application/json');
  try {
    const { email } = req.body;
    if (!email) {
      if (isJson) return res.status(400).json({ success: false, message: 'Thiếu email' });
      req.flash('error', 'Thiếu email!');
      return res.redirect(req.get('Referrer') || '/auth/forgot-password');
    }
    const user = await User.findOne({ email, deleted: false }).lean();
    if (!user) {
      if (isJson) return res.status(404).json({ success: false, message: 'Email không tồn tại hoặc đã bị khóa' });
      req.flash('error', 'Email không tồn tại hoặc đã bị khóa!');
      return res.redirect(req.get('Referrer') || '/auth/forgot-password');
    }

    await Otp.deleteOne({ email }).catch(() => { });

    const otp = generate.generaterandomNumber(6);
    await new Otp({
      email,
      otp,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    }).save();

    const subject = 'Yêu cầu đặt lại mật khẩu - Eco-Track';
    const greetingName = user?.fullName ? ` ${user.fullName}` : '';
    const html = `
    <!doctype html>
    <html lang="vi">
    <head>
      <meta charset="UTF-8">
      <title>Eco-Track - Xác nhận OTP</title>
    </head>
    <body style="margin:0;padding:0;background:#f3faf6;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3faf6;padding:24px 0;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:32px 24px;box-shadow:0 8px 24px rgba(0,0,0,0.04);">
              <tr>
                <td align="center" style="padding-bottom:24px;">
                  <img src="https://raw.githubusercontent.com/SIU-Sirocco-2025/Eco-Track/refs/heads/main/public/client/image/logo.png" alt="Eco-Track Logo" style="width:72px;height:72px;border-radius:50%;background:#e8f7ee;border:3px solid #2ecc71;object-fit:cover;display:inline-block;" />
                  <h1 style="margin:16px 0 4px;font-size:22px;font-weight:600;color:#222;">Eco-Track</h1>
                  <p style="margin:0;font-size:14px;color:#6c757d;">Yêu cầu đặt lại mật khẩu</p>
                </td>
              </tr>
              <tr>
                <td style="font-size:14px;color:#343a40;line-height:1.6;">
                  <p style="margin:0 0 12px;">Xin chào${greetingName},</p>
                  <p style="margin:0 0 16px;">
                    Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản sử dụng email
                    <strong>${email}</strong>. Vui lòng sử dụng mã OTP bên dưới để xác nhận.
                  </p>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding:20px 0 24px;">
                  <div style="display:inline-block;padding:14px 28px;border-radius:999px;border:1px dashed #2ecc71;background:#e8f7ee;color:#27ae60;font-size:28px;font-weight:700;letter-spacing:6px;">
                    ${otp}
                  </div>
                  <p style="margin:16px 0 0;font-size:13px;color:#6c757d;">
                    Mã có hiệu lực trong <strong>5 phút</strong>.
                  </p>
                </td>
              </tr>
              <tr>
                <td style="font-size:13px;color:#6c757d;line-height:1.6;">
                  <p style="margin:0 0 12px;">
                    Nếu bạn không thực hiện yêu cầu này, hãy bỏ qua email và đảm bảo
                    không chia sẻ mã OTP cho bất kỳ ai.
                  </p>
                  <p style="margin:0;">
                    Trân trọng,<br>
                    <strong>Đội ngũ Eco-Track</strong>
                  </p>
                </td>
              </tr>
              <tr>
                <td style="padding-top:24px;border-top:1px solid #f1f3f5;font-size:11px;color:#adb5bd;text-align:center;">
                  <p style="margin:0;">
                    Bạn nhận được email này vì đã yêu cầu đặt lại mật khẩu trên website Eco-Track.
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>`;
    await sendMailHelper.sendMail(email, subject, html);

    if (isJson) return res.json({ success: true, message: 'Đã gửi OTP', email });

    return res.redirect(`/auth/otp?email=${encodeURIComponent(email)}`);
  } catch (err) {
    console.error('Forgot password error:', err);
    if (isJson) return res.status(500).json({ success: false, message: 'Lỗi server', error: err.message });
    req.flash('error', 'Có lỗi xảy ra, vui lòng thử lại!');
    return res.redirect(req.get('Referrer') || '/auth/forgot-password');
  }
};

// [POST] /auth/otp (Xác minh OTP + đổi mật khẩu)
module.exports.verifyOtpAndReset = async (req, res) => {
  const isJson = req.is('application/json') || (req.headers['content-type'] || '').includes('application/json');
  try {
    const { email, otp, password } = req.body;
    if (!email || !otp || !password) {
      const msg = 'Thiếu email, OTP hoặc mật khẩu mới';
      return isJson
        ? res.status(400).json({ success: false, message: msg })
        : res.redirect('/auth/forgot-password');
    }
    if (password.length < 6) {
      const msg = 'Mật khẩu mới phải >= 6 ký tự';
      return isJson
        ? res.status(400).json({ success: false, message: msg })
        : res.redirect('/auth/forgot-password');
    }

    const otpDoc = await Otp.findOne({ email, otp }).lean();
    if (!otpDoc) {
      const msg = 'OTP không hợp lệ';
      return isJson
        ? res.status(400).json({ success: false, message: msg })
        : res.redirect('/auth/forgot-password');
    }
    if (otpDoc.expiresAt < new Date()) {
      await Otp.deleteOne({ _id: otpDoc._id }).catch(() => { });
      const msg = 'OTP đã hết hạn';
      return isJson
        ? res.status(400).json({ success: false, message: msg })
        : res.redirect('/auth/forgot-password');
    }

    const user = await User.findOne({ email, deleted: false }).lean();
    if (!user) {
      const msg = 'Tài khoản không tồn tại';
      return isJson
        ? res.status(404).json({ success: false, message: msg })
        : res.redirect('/auth/forgot-password');
    }

    await User.findByIdAndUpdate(user._id, { password: await hashPassword(password) });
    await Otp.deleteOne({ _id: otpDoc._id }).catch(() => { });

    if (isJson) return res.json({ success: true, message: 'Đổi mật khẩu thành công' });

    req.flash('success', 'Đổi mật khẩu thành công! Vui lòng đăng nhập.');
    return res.redirect('/auth/login');
  } catch (err) {
    console.error('Verify OTP error:', err);
    if (isJson) return res.status(500).json({ success: false, message: 'Lỗi server', error: err.message });
    req.flash('error', 'Có lỗi xảy ra, vui lòng thử lại!');
    return res.redirect('/auth/forgot-password');
  }
};

// [GET] /auth/otp (hiển thị lại form quên mật khẩu với email đã nhập để bước 2)
module.exports.otp = (req, res) => {
  const email = req.query.email || '';
  res.render('client/pages/auth/forgot-password.pug', {
    title: 'Quên mật khẩu',
    prefillEmail: email
  });
};

// [POST] /auth/register/send-otp - Gửi OTP
module.exports.sendRegisterOTP = async (req, res) => {
  const isJson = req.is('application/json');
  try {
    const { email } = req.body;

    if (!email) {
      if (isJson) return res.status(400).json({ success: false, message: 'Thiếu email' });
      req.flash('error', 'Vui lòng nhập email!');
      return res.redirect('/auth/register');
    }

    // Kiểm tra email đã tồn tại
    const existingUser = await User.findOne({ email, deleted: false }).lean();
    if (existingUser) {
      if (isJson) return res.status(400).json({ success: false, message: 'Email đã được đăng ký' });
      req.flash('error', 'Email đã được đăng ký!');
      return res.redirect('/auth/register');
    }

    // Xóa OTP cũ nếu có
    await Otp.deleteOne({ email }).catch(() => {});

    // Tạo OTP 6 số
    const otp = generate.generaterandomNumber(6);
    
    // Lưu OTP vào database (hết hạn sau 5 phút)
    await new Otp({
      email,
      otp,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    }).save();

    // Gửi email
    const subject = 'Xác thực đăng ký tài khoản Eco-Track';
    const html = `
    <!doctype html>
    <html lang="vi">
    <head>
      <meta charset="UTF-8">
      <title>Xác thực OTP - Eco-Track</title>
    </head>
    <body style="margin:0;padding:0;background:#f3faf6;font-family:system-ui,-apple-system,sans-serif;">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3faf6;padding:24px 0;">
        <tr>
          <td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:16px;padding:32px 24px;box-shadow:0 8px 24px rgba(0,0,0,0.04);">
              <tr>
                <td align="center" style="padding-bottom:24px;">
                  <img src="https://raw.githubusercontent.com/SIU-Sirocco-2025/Eco-Track/refs/heads/main/public/client/image/logo.png" alt="Eco-Track" style="width:72px;height:72px;border-radius:50%;background:#e8f7ee;border:3px solid #2ecc71;"/>
                  <h1 style="margin:16px 0 4px;font-size:22px;font-weight:600;color:#222;">Eco-Track</h1>
                  <p style="margin:0;font-size:14px;color:#6c757d;">Xác thực đăng ký tài khoản</p>
                </td>
              </tr>
              <tr>
                <td style="font-size:14px;color:#343a40;line-height:1.6;">
                  <p style="margin:0 0 12px;">Xin chào,</p>
                  <p style="margin:0 0 16px;">Cảm ơn bạn đã đăng ký tài khoản Eco-Track. Vui lòng sử dụng mã OTP bên dưới để xác thực email:</p>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding:20px 0 24px;">
                  <div style="display:inline-block;padding:14px 28px;border-radius:999px;border:1px dashed #2ecc71;background:#e8f7ee;color:#27ae60;font-size:28px;font-weight:700;letter-spacing:6px;">
                    ${otp}
                  </div>
                  <p style="margin:16px 0 0;font-size:13px;color:#6c757d;">Mã có hiệu lực trong <strong>5 phút</strong>.</p>
                </td>
              </tr>
              <tr>
                <td style="font-size:13px;color:#6c757d;line-height:1.6;">
                  <p style="margin:0 0 12px;">Nếu bạn không thực hiện đăng ký này, hãy bỏ qua email.</p>
                  <p style="margin:0;">Trân trọng,<br><strong>Đội ngũ Eco-Track</strong></p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>`;

    await sendMailHelper.sendMail(email, subject, html);

    if (isJson) {
      return res.json({ success: true, message: 'OTP đã được gửi đến email của bạn' });
    }

    req.flash('success', 'OTP đã được gửi! Vui lòng kiểm tra email.');
    return res.redirect('/auth/register');

  } catch (error) {
    console.error('Send OTP error:', error);
    if (isJson) {
      return res.status(500).json({ success: false, message: 'Lỗi server' });
    }
    req.flash('error', 'Có lỗi xảy ra, vui lòng thử lại!');
    return res.redirect('/auth/register');
  }
};

// [GET] /auth/google - Redirect to Google
module.exports.googleAuth = passport.authenticate('google', { 
  scope: ['profile', 'email'] 
});

// [GET] /auth/google/callback - Google callback
module.exports.googleAuthCallback = (req, res, next) => {
  passport.authenticate('google', (err, user, info) => {
    if (err) {
      console.error('Google auth error:', err);
      req.flash('error', 'Đăng nhập Google thất bại!');
      return res.redirect('/auth/login');
    }
    
    if (!user) {
      req.flash('error', 'Không thể xác thực tài khoản Google!');
      return res.redirect('/auth/login');
    }

    req.logIn(user, (err) => {
      if (err) {
        console.error('Login error:', err);
        req.flash('error', 'Lỗi khi đăng nhập!');
        return res.redirect('/auth/login');
      }

      // Lưu vào session
      req.session.user = {
        _id: user._id,
        fullName: user.fullName,
        email: user.email
      };

      req.flash('success', 'Đăng nhập Google thành công!');
      return res.redirect('/');
    });
  })(req, res, next);
};


// [GET] /auth/api-key - Lấy API key hiện tại
module.exports.getApiKey = async (req, res) => {
  try {
    if (!req.session?.user?._id) {
      return res.status(401).json({ success: false, message: 'Bạn cần đăng nhập!' });
    }

    const user = await User.findById(req.session.user._id)
      .select('apiKey email fullName')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại!' });
    }

    return res.json({
      success: true,
      apiKey: user.apiKey,
      email: user.email,
      fullName: user.fullName
    });
  } catch (error) {
    console.error('Get API key error:', error);
    return res.status(500).json({ success: false, message: 'Có lỗi xảy ra!', error: error.message });
  }
};

// [POST] /auth/api-key/regenerate - Tạo lại API key mới
module.exports.regenerateApiKey = async (req, res) => {
  try {
    if (!req.session?.user?._id) {
      return res.status(401).json({ success: false, message: 'Bạn cần đăng nhập!' });
    }

    const newApiKey = generate.generaterandomString(64);
    
    const user = await User.findByIdAndUpdate(
      req.session.user._id,
      { apiKey: newApiKey },
      { new: true }
    ).select('apiKey email fullName').lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'Tài khoản không tồn tại!' });
    }

    return res.json({
      success: true,
      message: 'Tạo API key mới thành công!',
      apiKey: user.apiKey,
      email: user.email,
      fullName: user.fullName
    });
  } catch (error) {
    console.error('Regenerate API key error:', error);
    return res.status(500).json({ success: false, message: 'Có lỗi xảy ra!', error: error.message });
  }
};
