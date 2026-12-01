// This literal is both the public JSON Schema and the source of the TypeScript command type.
const axis = {type:'number', minimum:-1, maximum:1} as const;
const id = {type:'string',minLength:1,maxLength:128} as const;
const tick = {type:'integer',minimum:0,maximum:Number.MAX_SAFE_INTEGER} as const;
function record<const P extends Record<string, unknown>>(properties:P) {
  return {type:'object',properties,required:Object.keys(properties),additionalProperties:false} as const;
}
const commandRules = record({
  schemaVersion:{const:'0.1'}, commandId:id, episodeId:id, expectedTick:tick, worldEpoch:tick,
  ticks:{type:'integer',minimum:1,maximum:120},
  input:record({pitch:axis,roll:axis,yaw:axis,boost:{type:'boolean'},surface:{enum:['none','capture','release']}})
});
export const commandSchema = structuredClone(commandRules);
type Infer<S> = S extends {const:infer V} ? V : S extends {enum:readonly (infer V)[]} ? V :
  S extends {properties:infer P} ? {-readonly [K in keyof P]:Infer<P[K]>} :
  S extends {type:'string'} ? string : S extends {type:'boolean'} ? boolean : number;
export type Command = Infer<typeof commandSchema>;
interface Rule {type?:string;const?:string;enum?:readonly string[];properties?:Record<string,Rule>;
  minimum?:number;maximum?:number;minLength?:number;maxLength?:number}
export function invalidField(value:unknown, rule:Rule=commandRules, path='command'):string|undefined {
  if (rule.properties) {
    if (!value || typeof value!=='object' || Array.isArray(value)) return path;
    const fields=value as Record<string,unknown>;
    for (const key of Object.keys(fields)) if (!Object.hasOwn(rule.properties,key)) return path+'.'+key;
    for (const [key,child] of Object.entries(rule.properties)) {
      const err=invalidField(Object.hasOwn(fields,key)?fields[key]:undefined,child,path+'.'+key);
      if (err) return err;
    }
    return;
  }
  if (rule.const!==undefined) return value===rule.const?undefined:path;
  if (rule.enum) return rule.enum.includes(value as string)?undefined:path;
  if (rule.type==='string') return typeof value==='string' && Array.from(value).length>=rule.minLength! && Array.from(value).length<=rule.maxLength!?undefined:path;
  if (rule.type==='boolean') return typeof value==='boolean'?undefined:path;
  return typeof value==='number' && Number.isFinite(value) && value>=rule.minimum! && value<=rule.maximum! &&
    (rule.type!=='integer'||Number.isSafeInteger(value))?undefined:path;
}
