// SPDX-License-Identifier: GPL-3.0-or-later
// © 2025 SIU_Sirocco – Phát hành theo GPL-3.0
// This file is part of Eco-Track.
// Eco-Track is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License.
// Eco-Track is distributed WITHOUT ANY WARRANTY; see LICENSE for details.
// See LICENSE in the project root for full license text.
const { randomInt } = require('node:crypto');
module.exports.generaterandomString = (length) => {
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        const randomIndex = randomInt(charset.length);
        result += charset[randomIndex];
    }
    return result;
};

module.exports.generaterandomNumber = (length) => {
    const charset = '0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
        const randomIndex = randomInt(charset.length);
        result += charset[randomIndex];
    }
    return result;
};
