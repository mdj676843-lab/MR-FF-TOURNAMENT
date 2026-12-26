const express=require("express");
const session=require("express-session");
const SQLiteStore=require("connect-sqlite3")(session);
const bcrypt=require("bcryptjs");
const helmet=require("helmet");
const rateLimit=require("express-rate-limit");
const sqlite3=require("sqlite3").verbose();
const {open}=require("sqlite");
const path=require("path");
const fs=require("fs");

const app=express();
const PORT=process.env.PORT||3000;
const production=process.env.NODE_ENV==="production";
const required=["SESSION_SECRET","ADMIN_USERNAME","ADMIN_PASSWORD"];
for(const k of required)if(!process.env[k]){console.error(`Missing required environment variable: ${k}`);process.exit(1)}
if(process.env.ADMIN_PASSWORD.length<12){console.error("ADMIN_PASSWORD must be at least 12 characters.");process.exit(1)}
if(process.env.SESSION_SECRET.length<32){console.error("SESSION_SECRET must be at least 32 characters.");process.exit(1)}
if(production)app.set("trust proxy",1);
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"20kb"}));
app.use(session({store:new SQLiteStore({db:"sessions.sqlite",dir:process.env.DATA_DIR||"./data"}),secret:process.env.SESSION_SECRET,resave:false,saveUninitialized:false,cookie:{httpOnly:true,sameSite:"strict",secure:production,maxAge:1000*60*60*8}}));

const dbPromise=(async()=>{
 const dir=process.env.DATA_DIR||"./data";fs.mkdirSync(dir,{recursive:true});
 const db=await open({filename:path.join(dir,"mrff.sqlite"),driver:sqlite3.Database});
 await db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS admins(id INTEGER PRIMARY KEY,username TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS tournaments(id INTEGER PRIMARY KEY AUTOINCREMENT,title TEXT NOT NULL,mode TEXT NOT NULL,date TEXT NOT NULL,slots INTEGER NOT NULL DEFAULT 48,status TEXT NOT NULL DEFAULT 'open',created_at TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS registrations(id INTEGER PRIMARY KEY AUTOINCREMENT,tournament_id INTEGER NOT NULL,player TEXT NOT NULL,uid TEXT NOT NULL,contact TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(tournament_id) REFERENCES tournaments(id));
 CREATE TABLE IF NOT EXISTS results(id INTEGER PRIMARY KEY AUTOINCREMENT,tournament_id INTEGER NOT NULL,player TEXT NOT NULL,points INTEGER NOT NULL DEFAULT 0,created_at TEXT DEFAULT CURRENT_TIMESTAMP,FOREIGN KEY(tournament_id) REFERENCES tournaments(id));`);
 const username=process.env.ADMIN_USERNAME;
 const found=await db.get("SELECT id FROM admins WHERE username=?",[username]);
 if(!found){const hash=await bcrypt.hash(process.env.ADMIN_PASSWORD,12);await db.run("INSERT INTO admins(username,password_hash) VALUES(?,?)",[username,hash]);}
 const n=await db.get("SELECT COUNT(*) AS n FROM tournaments");
 if(!n.n)for(const t of [["MR Solo Showdown","Solo","2027-01-03",48],["MR Duo Clash","Duo","2027-01-05",24],["MR Squad Championship","Squad","2027-01-08",12]])await db.run("INSERT INTO tournaments(title,mode,date,slots) VALUES(?,?,?,?)",t);
 return db;
})();
const loginLimiter=rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:true,legacyHeaders:false,message:{error:"Too many login attempts. Try again later."}});
function admin(req,res,next){if(!req.session.adminId)return res.status(401).json({error:"Admin login required"});next()}
function clean(v,max){return typeof v==="string"?v.trim().slice(0,max):""}
app.use("/api/admin/login",loginLimiter);
app.get("/api/tournaments",async(req,res)=>{const db=await dbPromise;const tournaments=await db.all("SELECT id,title,mode,date,slots,status FROM tournaments WHERE status='open' ORDER BY date,id");res.json({tournaments})});
app.post("/api/registrations",async(req,res)=>{const db=await dbPromise;const player=clean(req.body.player,28),uid=clean(req.body.uid,15),contact=clean(req.body.contact,80),id=Number(req.body.tournamentId);if(!player||!/^[0-9]{5,15}$/.test(uid)||!Number.isInteger(id))return res.status(400).json({error:"Enter a valid player name, UID and tournament."});const t=await db.get("SELECT id FROM tournaments WHERE id=? AND status='open'",[id]);if(!t)return res.status(404).json({error:"Tournament not found or closed."});await db.run("INSERT INTO registrations(tournament_id,player,uid,contact) VALUES(?,?,?,?)",[id,player,uid,contact||null]);res.status(201).json({ok:true})});
app.post("/api/admin/login",async(req,res)=>{const db=await dbPromise;const username=clean(req.body.username,60),password=typeof req.body.password==="string"?req.body.password:"";const user=await db.get("SELECT id,username,password_hash FROM admins WHERE username=?",[username]);if(!user||!(await bcrypt.compare(password,user.password_hash)))return res.status(401).json({error:"Incorrect username or password."});req.session.regenerate(err=>{if(err)return res.status(500).json({error:"Could not create session"});req.session.adminId=user.id;req.session.username=user.username;res.json({ok:true})})});
app.get("/api/admin/me",admin,(req,res)=>res.json({username:req.session.username}));
app.post("/api/admin/logout",admin,(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.get("/api/admin/registrations",admin,async(req,res)=>{const db=await dbPromise;const registrations=await db.all("SELECT r.id,r.player,r.uid,r.contact,r.created_at,t.title AS tournament_title FROM registrations r JOIN tournaments t ON t.id=r.tournament_id ORDER BY r.created_at DESC LIMIT 500");res.json({registrations})});
app.post("/api/admin/tournaments",admin,async(req,res)=>{const db=await dbPromise;const title=clean(req.body.title,45),mode=clean(req.body.mode,10),date=clean(req.body.date,10);if(title.length<3||!["Solo","Duo","Squad"].includes(mode)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||Number.isNaN(Date.parse(date)))return res.status(400).json({error:"Enter a valid title, mode and date."});const result=await db.run("INSERT INTO tournaments(title,mode,date) VALUES(?,?,?)",[title,mode,date]);res.status(201).json({id:result.lastID})});
app.use(express.static(path.join(__dirname,"public")));
app.use((err,req,res,next)=>{console.error(err);res.status(500).json({error:"Server error"})});
app.listen(PORT,()=>console.log(`MR FF TOURNAMENT running on port ${PORT}`));
