function VisitorModal({
  visitor,
  onClose,
}) {
  if (!visitor) return null;

  return (
    <div style={styles.overlay}>

      <div style={styles.modal}>

        <button
          style={styles.closeBtn}
          onClick={onClose}
        >
          ✕
        </button>

        <h2>
          Visitor Details
        </h2>

        <p>
          <strong>Name:</strong>{" "}
          {visitor.name}
        </p>

        <p>
          <strong>Email:</strong>{" "}
          {visitor.email}
        </p>

        <p>
          <strong>Company:</strong>{" "}
          {visitor.company}
        </p>

        <p>
          <strong>Purpose:</strong>{" "}
          {visitor.purpose}
        </p>

        <p>
          <strong>Country:</strong>{" "}
          {visitor.country}
        </p>

        <p>
          <strong>Meet Person:</strong>{" "}
          {visitor.meetPerson}
        </p>

        <p>
          <strong>Status:</strong>{" "}
          {visitor.status}
        </p>

        {/* SIGNATURE */}

        {visitor.signature && (
          <img
            src={
              visitor.signature
            }
            alt="signature"
            style={
              styles.signature
            }
          />
        )}

      </div>

    </div>
  );
}

const styles = {
  overlay: {
    position: "fixed",

    top: 0,

    left: 0,

    width: "100%",

    height: "100%",

    background:
      "rgba(0,0,0,0.7)",

    display: "flex",

    justifyContent:
      "center",

    alignItems: "center",

    zIndex: 999,
  },

  modal: {
    background: "#1e293b",

    padding: "30px",

    borderRadius: "20px",

    width: "400px",

    color: "white",

    position: "relative",
  },

  closeBtn: {
    position: "absolute",

    top: "15px",

    right: "15px",

    border: "none",

    background: "red",

    color: "white",

    borderRadius: "50%",

    width: "30px",

    height: "30px",

    cursor: "pointer",
  },

  signature: {
    width: "100%",

    background: "white",

    borderRadius: "10px",

    marginTop: "20px",
  },
};

export default VisitorModal;