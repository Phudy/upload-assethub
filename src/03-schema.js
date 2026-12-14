const COLS = ["BusA","ศ.ต้นทุน","ชื่อ ศ.ต้นทุน","สินทรัพย์","SNo.","คำอธิบายของสินทรัพย์",
  "เลขที่ผลิตภัณฑ์","เลขที่สินค้าคงคลัง","Cap.date","   มูลค่าการได้มา","     ค่าเสื่อมสะสม",
  "   มูลค่าตามบัญชี","Pers.No.","ชื่อพนักงาน","ตำแหน่ง","ศ.ต้นทุน HR","Data Date","ASS.NO.",
  "Status","Status Name","คลาส","ชื่อคลาส"];
const W = [72,112,132,112,62,330,150,196,102,132,132,132,92,190,230,140,102,128,80,168,80,176];
const NUM = new Set([9,10,11]);
const CODE = new Set([3,4,8,12,17,18,20]);
const NUMCOLS = [3,4,9,10,11,12];        // คอลัมน์ (นับจาก 0) ที่ต้องเก็บเป็นตัวเลขในชีต
const MONEYCOLS = [10,11,12];            // คอลัมน์ (นับจาก 1) J K L ที่ต้องจัดรูปแบบยอดเงิน
const ROW_H = 33;

const store = {hub1:null, hub2:null, hr:null};
let merged = [], view = [], report = null;
let visible = COLS.map(() => true);
let sortCol = -1, sortDir = 1;
