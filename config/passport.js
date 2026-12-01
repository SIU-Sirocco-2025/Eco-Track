// SPDX-License-Identifier: GPL-3.0-or-later
// © 2025 SIU_Sirocco – Phát hành theo GPL-3.0
// This file is part of Eco-Track.
// Eco-Track is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License.
// Eco-Track is distributed WITHOUT ANY WARRANTY; see LICENSE for details.
// See LICENSE in the project root for full license text.
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/user.model');

// Kiểm tra biến môi trường
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID?.trim();
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET?.trim();
const GOOGLE_CALLBACK_URL = process.env.GOOGLE_CALLBACK_URL?.trim() ||
  (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000/auth/google/callback');
const googleOAuthEnabled = Boolean(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET && GOOGLE_CALLBACK_URL);

if (!googleOAuthEnabled) {
  console.warn('Google OAuth chưa cấu hình. Kiểm tra GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET và GOOGLE_CALLBACK_URL.');
} else {
  console.log('✓ Google OAuth configured');
}

passport.serializeUser((user, done) => {
  done(null, user._id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id).lean();
    done(null, user);
  } catch (error) {
    done(error, null);
  }
});

if (googleOAuthEnabled) {
  passport.use(new GoogleStrategy({
      clientID: GOOGLE_CLIENT_ID,
      clientSecret: GOOGLE_CLIENT_SECRET,
      callbackURL: GOOGLE_CALLBACK_URL,
      state: true,
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        const email = profile.emails?.find(entry => entry.verified === true)?.value;
        if (!profile.id || !email) return done(null, false);
        let user = await User.findOne({ googleId: profile.id });
        if (!user) {
          user = await User.findOne({ email });
          if (user && !user.googleId && !user.deleted && user.status === 'active') {
            user = await User.findOneAndUpdate(
              { _id: user._id, deleted: false, status: 'active', googleId: { $in: [null, profile.id] } },
              { googleId: profile.id, authProvider: 'google' }, { new: true }
            );
            if (!user) return done(null, false);
          }
        }
        if (user) return done(null, !user.deleted && user.status === 'active' && user.googleId === profile.id ? user : false);

        // Tạo user mới - KHÔNG CÓ PASSWORD
        const newUser = await new User({
          googleId: profile.id,
          email,
          fullName: profile.displayName,
          avatar: profile.photos?.[0]?.value,
          authProvider: 'google',
          status: 'active'
          // Không set password ở đây
        }).save();

        done(null, newUser);
      } catch (error) {
        done(error, null);
      }
    }
  ));
}

module.exports = { passport, googleOAuthEnabled };
