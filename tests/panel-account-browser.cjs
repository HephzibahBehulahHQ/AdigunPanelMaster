/* Local-only integration test. Real WASM editor and ZIP. No external email or database. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');
const base=process.env.PANELMASTER_ACCOUNT_PACKAGE||'http://127.0.0.1:4876/';
const packaged=Boolean(process.env.PANELMASTER_ACCOUNT_PACKAGE);
if(new URL(base).hostname!=='127.0.0.1')throw Error('Local test server required');
const resolve=file=>path.resolve('frontend',file);
(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']});
 try{
  const ctx=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
  const projects=new Map();
  const ticket='aa'.repeat(12)+'.'+'bb'.repeat(32);
  let mode,email;
  await ctx.route('**/*',async r=>{
    const url=r.request().url();
    if(!packaged&&url===base){
      const html=(await fs.readFile('index.html','utf8')).replace('</body>','<link rel="stylesheet" href="frontend/panel-account.css"><script type="module" src="frontend/panel-account.mjs"></script></body>');
      return r.fulfill({contentType:'text/html',body:html});
    }
    if(url.endsWith('/frame.js'))return r.fulfill({path:resolve('bridge/frame.js')});
    if(url.startsWith(base))return r.continue();
    if(!url.endsWith('functions/v1/adigunpanelmaster-accounts'+(packaged?'-stage':'')))return r.abort();
    const headers={'access-control-allow-origin':new URL(base).origin,'access-control-allow-headers':'content-type'};
    if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers});
    const {step,tickets,operation,payload,...body}=r.request().postDataJSON();
    const reply=(result)=>r.fulfill({json:result,headers});
    const signed={step:'signed-in',expiresAt:Date.now()+1800000,remainingMs:1800000};
    if(step==='guest')return reply(tickets.session?signed:{step:'guest',remainingMs:240000});
    if(step==='begin'){mode=body.mode;email=body.email;return reply({step:'verify',ticketUpdates:{challenge:ticket}})}
    if(step==='verify')return reply(mode==='sign-in'?{...signed,ticketUpdates:{challenge:null,session:ticket}}:
      {step:mode==='register'?'registered':'password-reset',ticketUpdates:{challenge:null}});
    if(step==='sign-out')return reply({step:'signed-out',ticketUpdates:{session:null}});
    assert.equal(step,'workspace');assert.equal(tickets.session,ticket);
    if(!projects.has(email))projects.set(email,{owner:email,email,vault:(email[0]==='a'?'ab':'cd').repeat(32),projects:[]});
    const data=projects.get(email);
    if(operation==='profile')Object.assign(data,payload);
    if(operation==='save')data.projects.push({...payload,revision:1});
    const item=data.projects.find(x=>x.id===payload.id);
    if(operation==='rename')Object.assign(item,{name:payload.name,revision:item.revision+1});
    return reply({step:'workspace',result:item||data});
  });
  const errors=[];
  const open=async()=>{
    const page=await ctx.newPage();page.on('pageerror',err=>errors.push(err.message));
    await page.goto(base+(packaged?'account-preview.html':'')+'#studio',{waitUntil:'domcontentloaded'});
    await page.locator('#studio:not([inert]) #account[data-member]').waitFor();
    return page;
  };
  const page=await open(),frame=page.frameLocator('#cad');
  const dialog=page.locator('#pm-account');
  const showAccount=async p=>{
    if(!await p.locator('#pm-account[open]').count())await p.locator('#account').click();
  };
  const account=()=>showAccount(page);
  const click=name=>dialog.getByRole('button',{name,exact:true}).click();
  const input=(type,value)=>dialog.locator('input[type='+type+']').fill(value);
  async function auth(action,email){
    if(action!=='Sign in')await click(action);
    await input('email',email);await input('password','synthetic password');
    await dialog.locator('form button[type=submit]').click();
    await input('text','123456');
    await click('Verify code');
    if(action==='Sign in')await page.locator('#account[data-member=true]').waitFor({timeout:30000});
    else await dialog.locator('[type=email]').waitFor();
  }
  await account();
  if(packaged)assert.match(await dialog.innerText(),/Account preview/);
  assert(await dialog.evaluate(e=>e.scrollHeight<=e.clientHeight));
  await page.screenshot({path:'.work/pm-account-login.png'});
  for(const lang of ['en','de','yo','pcm']){
    await page.evaluate(lang=>{document.documentElement.lang=lang},lang);
    await page.keyboard.press('Escape');
    await account();
    assert(await dialog.evaluate(e=>e.scrollHeight<=e.clientHeight));
  }
  await page.evaluate(()=>{document.documentElement.lang='en'});
  await page.keyboard.press('Escape');await account();
  await auth('Create account','a@example.test');
  await auth('Forgot password?','a@example.test');
  await auth('Sign in','a@example.test');
  await require('./native_ready.cjs')(frame);
  await account();await click('Profile');await input('text','Panel builder');
  await dialog.locator('input[type=file]').setInputFiles(resolve('panel-192.png'));
  await dialog.locator('img:not([hidden])').waitFor();
  await click('Save');
  await dialog.getByText('Panel builder').waitFor();
  const picture=await dialog.locator('img').getAttribute('src');
  assert.match(picture,/^data:image\/jpeg;base64,/);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('#account[data-member=true]').waitFor();
  await account();await dialog.getByText('Panel builder').waitFor();
  assert.equal(await dialog.locator('img').getAttribute('src'),picture);
  assert.equal(await dialog.locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth}),160);
  console.log('PASS profile and JPEG thumbnail persist after reload');
  await require('./native_ready.cjs')(frame);
  await click('Close');
  await frame.locator('#start-wired').click();await frame.locator('#dc-kit').click();
  assert.equal(await frame.locator('[data-wire]').count(),12);
  await frame.locator('#dc-save').click();
  await input('text','Owner panel');
  for(const key of ['This browser','Private cloud']){
    await click(key);await dialog.getByText('Saved and checked · '+key).waitFor();
  }
  await page.evaluate(()=>{window.showSaveFilePicker=undefined});
  const [download]=await Promise.all([page.waitForEvent('download'),click('Device file')]);
  const archive=await fs.readFile(await download.path());
  assert.equal(archive.toString('base64'),projects.get(email).projects[0].archive);
  const digest=createHash('sha256').update(archive).digest('hex');
  async function checkNative(target=frame){
    await target.locator('#dc-studio').waitFor();
    assert.equal(await target.locator('[data-wire]').count(),12);
    const value=await target.locator('body').evaluate(async()=>{
      const bytes=await globalThis.PanelNativeFiles.bytes();
      const hash=await crypto.subtle.digest('SHA-256',bytes);
      return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
    });
    assert.equal(value,digest);
  }
  assert.match(await dialog.locator('output').innerText(),/Download requested/);
  await click('Back');await click('My projects');
  await click('Rename');await input('text','Local panel');await click('Rename');
  await dialog.getByText('Local panel').waitFor();
  page.on('dialog',d=>d.accept());
  await click('Open');
  await dialog.waitFor({state:'hidden',timeout:60000});
  await frame.locator('#quick-library').click();await checkNative();
  await account();await click('My projects');await click('Private cloud');
  await click('Rename');await input('text','Cloud panel');await click('Rename');
  await dialog.getByText('Cloud panel').waitFor();
  await click('Open');
  await dialog.waitFor({state:'hidden',timeout:60000});
  await frame.locator('#quick-library').click();await checkNative();
  await account();await click('My projects');
  await dialog.getByText('Local panel').waitFor();
  await dialog.locator('input[type=file]').setInputFiles({name:'Owner panel.zip',mimeType:'application/zip',buffer:archive});
  await dialog.waitFor({state:'hidden',timeout:60000});
  await frame.locator('#quick-library').click();await checkNative();
  console.log('PASS device, browser and cloud ZIP re-export match native bytes after rename and reopen');
  const second=await open();await showAccount(second);
  const other=second.locator('#pm-account');
  await other.locator('input[type=email]').fill('a@example.test');
  await other.locator('input[type=password]').fill('synthetic password');
  await other.locator('button[type=submit]').click();await other.locator('input[type=text]').fill('123456');await other.locator('button[type=submit]').click();
  await second.locator('#account[data-member=true]').waitFor();
  const frame2=second.frameLocator('#cad');
  await require('./native_ready.cjs')(frame2);
  await showAccount(second);
  assert.equal(await other.locator('img').getAttribute('src'),picture);
  await other.getByRole('button',{name:'My projects'}).click();
  await other.getByText('Local panel').waitFor();
  await other.getByRole('button',{name:'Open',exact:true}).click();
  await other.waitFor({state:'hidden',timeout:60000});
  await frame2.locator('#quick-library').click();await checkNative(frame2);
  await showAccount(second);
  await account();await click('Sign out');
  for(const p of [page,second])await p.locator('#studio:not([inert]) #account[data-member=false]').waitFor();
  for(const p of [page,second]){
    const f=p.frameLocator('#cad');
    await require('./native_ready.cjs')(f);
    assert.equal(await f.locator('body').evaluate(()=>globalThis.PanelNativeFiles.hasWork()),false);
    assert.equal(await p.locator('#pm-account img').count(),0);
    assert.equal(await p.locator('#pm-account').getByText(/Panel builder|Local panel|Cloud panel/).count(),0);
  }
  console.log('PASS both native canvases and both profile dialogs cleared');
  await second.close();
  await account();await auth('Sign in','b@example.test');await account();
  assert.equal(await dialog.locator('img').count(),0);
  assert.equal(await dialog.getByText('Panel builder').count(),0);
  await click('My projects');
  await dialog.getByText('No saved projects here.').waitFor();
  await click('Private cloud');await dialog.getByText('No saved projects here.').waitFor();
  await click('Back');await click('Sign out');
  await page.locator('#studio:not([inert]) #account[data-member=false]').waitFor();
  await account();await auth('Sign in','a@example.test');await account();
  assert.equal(await dialog.locator('img').getAttribute('src'),picture);
  await click('My projects');await dialog.getByText('Local panel').waitFor();
  await click('Private cloud');await dialog.getByText('Cloud panel').waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS isolated account UI, browser + cloud ZIP reopen with 12 wires, rename, two tabs and two owners');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
