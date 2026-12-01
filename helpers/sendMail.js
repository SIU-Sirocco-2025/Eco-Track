// SPDX-License-Identifier: GPL-3.0-or-later
// © 2025 SIU_Sirocco – Phát hành theo GPL-3.0
// This file is part of Eco-Track.
// Eco-Track is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License.
// Eco-Track is distributed WITHOUT ANY WARRANTY; see LICENSE for details.
// See LICENSE in the project root for full license text.
const nodemailer = require("nodemailer");

module.exports.sendMail = (email, subject, html) => {
    const config = process.env.SMTP_HOST ? {
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === 'true'
    } : { service: 'gmail' };
    if (process.env.EMAIL_USER || process.env.EMAIL_PASS) {
        config.auth = { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS };
    }
    const transporter = nodemailer.createTransport(config);
    
    const mailOptions = {
        from : process.env.SMTP_FROM || `Website Support Team <${process.env.EMAIL_USER || ''}>`,
        to: email,
        subject: subject,
        html: html
    }

    return transporter.sendMail(mailOptions).catch(() => {
        throw new Error('SMTP chưa chấp nhận thư.');
    });
}
