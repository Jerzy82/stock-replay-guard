// SPDX-License-Identifier: Apache-2.0
import {replay} from './ledger.mjs';import {cases} from './fixtures.mjs';
for(const [name,c] of Object.entries(cases))console.log(name,JSON.stringify(replay(c.opening,c.watermark,c.events)));
