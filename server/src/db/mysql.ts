import mysql from 'mysql2/promise';

const pool = mysql.createPool({
  host: process.env.MYSQL_HOST || 'localhost',
  user: process.env.MYSQL_USER || 'root',
  port: Number(process.env.MYSQL_PORT) || 3306,
  password: process.env.MYSQL_PASSWORD || '<PASSWORD>',
  database: process.env.MYSQL_DATABASE || 'codebuddy',
  waitForConnections: true,
  connectionLimit: 2,
  queueLimit: 0,
});

//Test connection
export async function testConnection() {
  const conn = await pool.getConnection();
  console.log('MySQL connection established successfully');
  conn.release();
}

export default pool;