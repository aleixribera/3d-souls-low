'use strict';
// Ember Isle's figures and blows (pass 437): stand-ins while the Blender figures are built.
{
  MODEL_DEFS.eiWalker = { extends: 'cvThug' };
  MODEL_DEFS.eiSprite = { extends: 'hfDog' };
  MODEL_DEFS.eiBearer = { extends: 'cvHauler' };
  MODEL_DEFS.eiKeeper = { extends: 'hfCarillon' };
  const A = ATTACK_POSES;
  Object.assign(A, { eiRakeSwing: A.hollowSwing, eiRakeJab: A.enemyStab, eiCoalKick: A.anchorSweep, eiSpark: A.dogSnap, eiDive: A.dogPounce,
    eiYokeSwing: A.anchorSwing, eiShoulder: A.doorCharge, eiSpill: A.anchorDrop, eiCenserSwing: A.carTwo, eiCinderPalm: A.carPalm, eiCenserRound: A.carRing, eiCenserSlam: A.carStrike });
}
