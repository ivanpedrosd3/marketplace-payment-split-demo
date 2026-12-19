import mysql from 'mysql2/promise';
export function connect(){if(!process.env.DB_PASSWORD)throw new Error('Run npm run setup');return mysql.createPool({host:process.env.DB_HOST||'127.0.0.1',user:'demo',password:process.env.DB_PASSWORD,database:'marketplace_demo',connectionLimit:8,timezone:'Z'});}
