// SPDX-License-Identifier: GPL-3.0-or-later
// © 2025 SIU_Sirocco – Phát hành theo GPL-3.0
// This file is part of Eco-Track.
// Eco-Track is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License.
// Eco-Track is distributed WITHOUT ANY WARRANTY; see LICENSE for details.
// See LICENSE in the project root for full license text.

// [GET] /api/docs
module.exports.index = async (req, res) => {
  try {
    res.render('client/pages/docs/index', { 
      title: 'API Documentation - Eco-Track',
      pageTitle: 'API Documentation'
    });
  } catch (e) {
    console.error('Docs error:', e);
    res.status(500).send('Failed to render documentation');
  }
};
