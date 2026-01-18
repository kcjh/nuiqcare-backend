import bcrypt from "bcryptjs";
import cors from "cors";
import express from "express";
import mysql from "mysql2";

const app = express();
const port = process.env.PORT || 8081;


// ✅ Middleware
app.use(cors());
app.use(express.json());

// 🧠 Database connection
const db = mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "",
  database: "nuiqcare_db",
});

db.connect((err) => {
  if (err) console.error("❌ DB connection failed:", err);
  else console.log("✅ Connected to MySQL");
});

// ============================
// 🧾 REGISTER
// ============================
app.post("/register", async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password)
    return res.status(400).json({ message: "All fields are required" });

  db.query("SELECT id FROM users WHERE email = ?", [email], async (err, result) => {
    if (err) return res.status(500).json({ message: "Database error" });
    if (result.length > 0) return res.status(400).json({ message: "Email already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);
    db.query(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      [name, email, hashedPassword, "customer"],
      (err) => {
        if (err) return res.status(500).json({ message: "Insert failed" });
        res.status(200).json({ message: "Registration successful!" });
      }
    );
  });
});

// ============================
// 🔑 LOGIN
// ============================
app.post("/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ message: "Email and password required" });

  db.query("SELECT * FROM users WHERE email = ?", [email], async (err, results) => {
    if (err) return res.status(500).json({ message: "Database error" });
    if (results.length === 0)
      return res.status(400).json({ message: "Email not found" });

    const user = results[0];
    const match = await bcrypt.compare(password, user.password);
    if (!match)
      return res.status(401).json({ message: "Incorrect password" });

    res.status(200).json({
      message: "Login successful",
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  });
});

// ============================
// 👥 GET ALL USERS
// ============================
app.get("/users", (req, res) => {
  const sql = "SELECT id, name, email, role, created_at FROM users";
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ message: "Database error" });
    res.status(200).json(results);
  });
});

// ============================
// 🗓 APPOINTMENTS
// ============================
app.post("/appointments", (req, res) => {
  const { user_id, doctor_name, appointment_date, status, notes } = req.body;
  if (!user_id || !doctor_name || !appointment_date)
    return res.status(400).json({ message: "Missing required fields" });

  const sql =
    "INSERT INTO appointments (user_id, doctor_name, appointment_date, status, notes) VALUES (?, ?, ?, ?, ?)";
  db.query(
    sql,
    [user_id, doctor_name, appointment_date, status || "Pending", notes || ""],
    (err, result) => {
      if (err) return res.status(500).json({ message: "Database error" });
      res.status(200).json({ message: "Appointment booked!", id: result.insertId });
    }
  );
});

app.get("/appointments", (req, res) => {
  const sql = `
    SELECT a.id, u.name AS patient_name, a.doctor_name,
           a.appointment_date, a.status, a.notes
    FROM appointments a
    JOIN users u ON a.user_id = u.id
    ORDER BY a.appointment_date DESC
  `;
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ message: "Database error" });
    res.status(200).json(results);
  });
});

// ============================
// 🏥 INVENTORY CRUD (FIXED)
// ============================

// GET INVENTORY
app.get("/inventory", (req, res) => {
  const sql = `
    SELECT id, item_name, quantity, price, last_updated
    FROM inventory
    ORDER BY last_updated DESC
  `;
  db.query(sql, (err, results) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: "Database error" });
    }
    res.status(200).json(results);
  });
});

// CREATE INVENTORY
app.post("/inventory", (req, res) => {
  const { item_name, quantity, price } = req.body;

  if (!item_name || quantity === undefined || price === undefined) {
    return res.status(400).json({ message: "All fields are required" });
  }

  const sql =
    "INSERT INTO inventory (item_name, quantity, price) VALUES (?, ?, ?)";
  db.query(sql, [item_name, quantity, price], (err, result) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: "Insert failed" });
    }

    res.status(200).json({
      id: result.insertId,
      item_name,
      quantity,
      price,
      last_updated: new Date(),
    });
  });
});

// UPDATE INVENTORY
app.put("/inventory/:id", (req, res) => {
  const { id } = req.params;
  const { item_name, quantity, price } = req.body;

  const sql = `
    UPDATE inventory
    SET item_name = ?, quantity = ?, price = ?, last_updated = NOW()
    WHERE id = ?
  `;
  db.query(sql, [item_name, quantity, price, id], (err) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: "Update failed" });
    }
    res.status(200).json({ message: "Inventory updated" });
  });
});

// DELETE INVENTORY
app.delete("/inventory/:id", (req, res) => {
  const { id } = req.params;
  db.query("DELETE FROM inventory WHERE id = ?", [id], (err) => {
    if (err) {
      console.error(err);
      return res.status(500).json({ message: "Delete failed" });
    }
    res.status(200).json({ message: "Inventory deleted" });
  });
});

// ============================
// 🚀 START SERVER
// ============================
app.listen(port, "0.0.0.0", () => {
  console.log(`✅ Server running on port ${port}`);
});
