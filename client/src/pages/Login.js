import { useState } from "react";

function Login({
  onLogin,
}) {
  const [email, setEmail] =
    useState("");

  const [password,
    setPassword] =
    useState("");

  const handleLogin = () => {
    if (
      email ===
        "admin@gmail.com" &&
      password === "admin123"
    ) {
      localStorage.setItem(
        "isAdmin",
        "true"
      );

      onLogin();
    } else {
      alert(
        "Invalid Credentials"
      );
    }
  };

  return (
    <div style={styles.container}>

      <div style={styles.card}>

        <h1>Admin Login</h1>

        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) =>
            setEmail(
              e.target.value
            )
          }
          style={styles.input}
        />

        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) =>
            setPassword(
              e.target.value
            )
          }
          style={styles.input}
        />

        <button
          onClick={handleLogin}
          style={styles.button}
        >
          Login
        </button>

      </div>

    </div>
  );
}

const styles = {
  container: {
    minHeight: "100vh",

    display: "flex",

    justifyContent:
      "center",

    alignItems: "center",

    background:
      "linear-gradient(135deg,#020617,#0f172a)",
  },

  card: {
    width: "350px",

    background:
      "rgba(255,255,255,0.08)",

    padding: "30px",

    borderRadius: "20px",

    color: "white",

    display: "flex",

    flexDirection: "column",

    gap: "15px",
  },

  input: {
    padding: "14px",

    borderRadius: "12px",

    border: "none",

    outline: "none",
  },

  button: {
    padding: "14px",

    borderRadius: "12px",

    border: "none",

    background:
      "linear-gradient(135deg,#06b6d4,#3b82f6)",

    color: "white",

    fontWeight: "bold",

    cursor: "pointer",
  },
};

export default Login;