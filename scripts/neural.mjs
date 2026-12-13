import fs from 'node:fs'
const read=n=>fs.readFileSync('src/neural/'+n,'utf8')
export const neural=Buffer.from([read('NOTICE'),read('ort.js'),read('phoneme.mjs').split('\nexport {')[0],read('worker.js')].join('\n;\n')).toString('base64')

