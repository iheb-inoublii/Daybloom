import fs from 'node:fs'
import {gzipSync} from 'node:zlib'
const read=name=>fs.readFileSync('src/speech/'+name,'utf8')
const script=`/* German speech worker. meSpeak 2.0.2 (npm) and eSpeak, distributed under GPL.
https://registry.npmjs.org/mespeak/-/mespeak-2.0.2.tgz
${read('COPYING').replaceAll('*/','* /')}
*/
const module={exports:{}}
${read('ESpeak.js')}
const engine=module.exports
function require(){return engine}
${read('index.js')}
const synth=module.exports
synth.loadConfig(${read('mespeak_config.json')})
synth.loadVoice(${read('de.json')})
self.onmessage=({data:{ticket,word}})=>{
 try{
 const wav=synth.speak(word,{voice:'de',speed:145,pitch:49,rawdata:'arraybuffer'})
 if(!wav||wav.byteLength<=44)throw Error()
 self.postMessage({ticket,wav},[wav])
 }catch{self.postMessage({ticket,error:true})}
}
`
export const speech=gzipSync(script,{level:9}).toString('base64')

