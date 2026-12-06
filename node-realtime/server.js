require('dotenv').config();
const express = require('express');
const http = require('http');
const {Server} = require('socket.io');
const mysql = require('mysql/promise');
const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.set('view engine','ejs');
app.use(express.json());

const db = mysql.createPool({
    host:'localhost',
    user:'root',
    password:'',
    database:'db_toko_hybrid',
    waitForConnections:true,connectionLimit:10,queueLimit:0
});
async function getDashboardStats(){
    const [rows] = await db.query('SELECT COUNT(*) AS total_transaksi, COALESCE(SUM(total_harga)) as omzet FROM traksaksi');
    const [recent] = await db.query('select id,nama_produk,total_harga,created_at from transaksi order by id desc limit 5');
    return {
        stats:rows[0],recent:recent
    };
}
app.get('/dashboard', async (req,res)=>{
    try {
        const data = await getDashboardStats();
        res.render('dashboard',{data:data});
    }catch(err){
        console.error(err);
        res.status(500).send('Error fetching dashboard data');
    }
});
app.post('/api/internal/notify_sale',async(req,res)=>{
    const secret = req.headers['x-internal-secret'];
    if(secret !== process.env.INTERNAL_SECRET){
        return res.status(403).json({error:'Forbidden'});
    }
    try {
        const updatedData = await getDashboardStats();
        io.emit('update_dashboard',updatedData);
        res.json({message:'Notification sent'});
    }catch(err){
        console.error(err);
        res.status(500).json({error:'Internal Server Error'});
    }
})
server.listen(3000,()=>{
    console.log('Server is running on port 3000');
});