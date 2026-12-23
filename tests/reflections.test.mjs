import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'

const source=readFileSync('src/plus.js','utf8')
const {reflections,quoteIndex}=vm.runInNewContext(
  source.slice(source.indexOf('const reflections='),source.indexOf('const smallField'))+
  source.slice(source.indexOf('const quotePeriod='),source.indexOf('function quoteScene'))+
  ' ;({reflections,quoteIndex})'
)
const period=4*3600000
const lines=reflections.flatMap(group=>group.slice(1))
assert.ok(lines.length>=91)
assert.equal(new Set(lines).size,lines.length)
const cycle=Array.from({length:lines.length},(_,i)=>quoteIndex(i*period,0))
assert.equal(new Set(cycle).size,lines.length)
for(const i of cycle){
  assert.ok(reflections[i%reflections.length][1+Math.floor(i/reflections.length)])
  assert.equal(quoteIndex((i+1)*period-1,0),i)
  assert.equal(quoteIndex(i*period,1),quoteIndex((i+1)*period,0))
}
assert.equal(quoteIndex(lines.length*period,0),0)
