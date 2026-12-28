// SPDX-License-Identifier: Apache-2.0
const receive={id:'receipt-A',seq:1,op:'RECEIPT',qty:10};
const ship={id:'ship-B',seq:2,op:'SHIP',qty:7};
const later={id:'receipt-C',seq:3,op:'RECEIPT',qty:2};
export const cases={
  replay:{opening:0,watermark:3,events:[ship,receive,later,receive]},
  conflict:{opening:0,watermark:3,events:[ship,receive,later,{...receive,qty:11}]},
  gap:{opening:0,watermark:3,events:[receive,later]},
  prefix:{opening:0,watermark:2,events:[{...receive,seq:2},{...ship,seq:1}]},
  competing:{opening:0,watermark:2,events:[receive,ship,{...ship,id:'other-shipment'}]},
};
export const expected={replay:{status:'verified_calculation',closing:5},conflict:{status:'abstain',reason:'conflicting_id'},gap:{status:'abstain',reason:'missing_sequence'},prefix:{status:'abstain',reason:'negative_prefix'},competing:{status:'abstain',reason:'competing_sequence'}};
