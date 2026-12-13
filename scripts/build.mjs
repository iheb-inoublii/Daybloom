import fs from 'node:fs'
const read=f=>fs.readFileSync(f,'utf8')
const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f8f8fc"><title>Daybloom · Daily planner</title><link rel="icon" type="image/x-icon" sizes="16x16 32x32 48x48 64x64" href="/favicon.ico?v=1"><style>@font-face{font-family:Jakarta;font-weight:200 800;font-display:swap;src:url(data:font/woff2;base64,'+fs.readFileSync('src/font.woff2').toString('base64')+')}'+read('src/style.css')+read('src/extras.css')+read('src/account.css')+read('src/calls.css')+read('src/library.css')+'</style><body><div id="app"></div><dialog id="modal"></dialog><div id="toast" role="status"></div><script>let account=/*ACCOUNT*/;const icons='+read('src/icons.json')+';const exerciseDB='+read('src/catalog.json')+';const landscape='+JSON.stringify(read('src/scene.svg'))+';\n'+read('src/app.js').replace('// EXTRAS',()=>read('src/wellness.js')+'\n'+read('src/studio.js')+'\n'+read('src/calls.js')+'\n'+read('src/account.js')+'\n'+read('src/recovery.js')+'\n'+read('src/gym.js')+'\n'+read('src/friends.js')+'\n'+read('src/uploads.js'))+'</script></body></html>'
fs.mkdirSync('dist/server',{recursive:true})
fs.mkdirSync('dist/.openai',{recursive:true})
fs.cpSync('drizzle','dist/.openai/drizzle',{recursive:true})
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
fs.writeFileSync('dist/server/index.js','const FAVICON='+JSON.stringify(fs.readFileSync('src/favicon.ico').toString('base64'))+';\nconst HTML='+JSON.stringify(html)+';\n'+read('worker/mail.js')+'\n'+read('worker/profiles.js')+'\n'+read('worker/rooms.js')+'\n'+read('worker/friends.js')+'\n'+read('worker/files.js')+'\n'+read('worker/index.js'))
if(process.argv[2])fs.writeFileSync(process.argv[2],html)

