const listeners=new Set();

export const state={
  year:'26',
  path:'BAU',
  climate:'45', // '45' = SSP2-4.5, '85' = SSP5-8.5
  lang:'en',
  block:null,
};

export function setState(patch){
  const changed=Object.keys(patch).filter((k)=>state[k]!==patch[k]);
  if(!changed.length)return;
  Object.assign(state,patch);
  listeners.forEach((fn)=>fn(changed));
}

export function onChange(keys,fn){
  listeners.add((changed)=>changed.some((k)=>keys.includes(k))&&fn());
}

export const isFuture=(s=state)=>s.year==='35'||s.year==='50';

export function mapScenario(s=state){
  if(s.year==='none')return null;
  return isFuture(s)?s.path+s.year:'B26';
}

export const fieldName=(kind,scenario,climate)=>
  scenario==='B26'?`${kind}_B26`:`${kind}_${scenario}_${climate}`;
