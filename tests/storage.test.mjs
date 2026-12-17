import { test } from "node:test";
import assert from "node:assert/strict";
import { IDBFactory } from "fake-indexeddb";
import { library } from "../lib/local-store.ts";
import { itemSchema, makeNote, backupPayload, reviewNote, searchNotes } from "../lib/knowledge.ts";
import { collectImages, readBackup } from "../lib/image-backup.ts";
import { imageId, loadImage, imageUrl, syncPictures } from "../lib/note-images.ts";
const bytes = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+iC9sAAAAASUVORK5CYII=","base64"));
const id=await imageId(bytes);
const attachment = new Blob([bytes],{type:"image/png"});
const demo = itemSchema.parse({kind:"note",value:{...makeNote("图文", "対応手順"),richBody:{type:"doc",content:[
 {type:"image",attrs:{imageId:id,alt:"test.png"}},
 {type:"paragraph",content:[{type:"text",text:"注意事项",marks:[{type:"bold"}]}]}
]}}});
const noPictures={kind:"note",value:makeNote("more text")};
function fresh() {
  globalThis.indexedDB=new IDBFactory();
  syncPictures(new Map());
}
test("old site's complete JSON imports atomically with rich text, topics, scenes, reviews and image bytes",async()=>{
  fresh();
  const note = {...demo,value:reviewNote(demo.value,"learned",new Date())};
  const topic={kind:"topic",value:{id:"test",name:"场景测试",group:"操作"}};
  const scene={kind:"scene",value:{id:"handle",name:"対応",description:"",query:"手順",pinned:true,mode:"search",topicIds:["test"]}};
  const data=backupPayload([note,topic,scene]);
  const images=await collectImages(data.items,async()=>bytes);
  const input=await readBackup(JSON.stringify({...data,images}));
  const saved=await library({type:"merge",items:input.items},input.files);
  assert.equal(saved.items.length,3);
  assert.equal(saved.changed.length,3);
  syncPictures(new Map());
  const {items}=await library();
  const savedNote=items.find(r=>r.kind==="note").value;
  assert.deepEqual(savedNote,note.value);
  assert.equal(searchNotes([savedNote],"test.png",[]).length,1);
  assert.match(imageUrl(id),/^blob:/);
  assert.deepEqual(await loadImage(id),bytes);
  assert.deepEqual(await collectImages(items),images);
  assert.equal((await library({type:"merge",items:input.items},input.files)).changed.length,0);
});
test("prevents overwrites from an older tab and preserves linked images until the last use",async()=>{
  fresh();
  const second={kind:"note",value:{...demo.value,id:"other"}};
  const {changed:[first,other]}=await library({type:"merge",items:[demo,second]},new Map([[id,attachment]]));
  const edited={kind:"note",value:{...first.value,title:"新标题"}};
  const {changed:[newer]}=await library({type:"save",item:edited,revision:first.revision});
  await assert.rejects(library({type:"save",item:demo,revision:first.revision}),/更新/);
  await library({type:"delete",kind:first.kind,id:first.value.id,revision:newer.revision});
  assert.deepEqual(await loadImage(id),bytes);
  await library({type:"delete",kind:other.kind,id:other.value.id,revision:other.revision});
  assert.equal((await library()).items.length,0);
  await assert.rejects(loadImage(id));
});
test("partial backup or corrupted image cannot leave half-imported records",async()=>{
  fresh();
  await assert.rejects(library({type:"merge",items:[noPictures,demo]}),/缺少原图/);
  assert.equal((await library()).items.length,0);
  await assert.rejects(readBackup(JSON.stringify({...backupPayload([demo]),images:{[id]:"data:image/png;base64,YWJj"}})));
});
test("errors on disabled storage instead of falsely promising persistence",async()=>{
  globalThis.indexedDB=undefined;
  await assert.rejects(library(),/网站存储/);
});
