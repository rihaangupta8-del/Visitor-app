import {
  FaBriefcase,
  FaBuilding,
  FaClock,
  FaEnvelope,
  FaPlus,
  FaUserTie,
} from "react-icons/fa";

function AddEmployee({
  value,
  onChange,
  onSubmit,
}) {
  return (
    <form className="employeeForm" onSubmit={onSubmit}>
      <div className="employeeInputGroup">
        <FaUserTie />
        <input
          type="text"
          placeholder="Employee name"
          value={value.name}
          onChange={(event) =>
            onChange({
              ...value,
              name: event.target.value,
            })
          }
        />
      </div>

      <div className="employeeInputGroup">
        <span>+91</span>
        <input
          type="tel"
          placeholder="Employee phone number"
          value={value.phone}
          onChange={(event) =>
            onChange({
              ...value,
              phone: event.target.value,
            })
          }
        />
      </div>

      <div className="employeeInputGroup">
        <FaEnvelope />
        <input
          type="email"
          placeholder="Employee email"
          value={value.email}
          onChange={(event) =>
            onChange({
              ...value,
              email: event.target.value,
            })
          }
        />
      </div>

      <div className="employeeInputGroup">
        <FaBuilding />
        <input
          type="text"
          placeholder="Department"
          value={value.department}
          onChange={(event) =>
            onChange({
              ...value,
              department: event.target.value,
            })
          }
        />
      </div>

      <div className="employeeInputGroup">
        <FaBriefcase />
        <input
          type="text"
          placeholder="Designation"
          value={value.designation}
          onChange={(event) =>
            onChange({
              ...value,
              designation: event.target.value,
            })
          }
        />
      </div>

      <div className="employeeInputGroup">
        <FaUserTie />
        <select
          value={value.availability}
          onChange={(event) =>
            onChange({
              ...value,
              availability: event.target.value,
            })
          }
        >
          <option value="Available">Available</option>
          <option value="Busy">Busy</option>
          <option value="In Meeting">In Meeting</option>
          <option value="Out of Office">Out of Office</option>
        </select>
      </div>

      <div className="employeeInputGroup">
        <FaClock />
        <input
          type="time"
          title="Usual stay until time"
          value={value.usualStayUntilTime || ""}
          onChange={(event) =>
            onChange({
              ...value,
              usualStayUntilTime: event.target.value,
            })
          }
        />
      </div>

      <button type="submit">
        <FaPlus />
        Add Employee
      </button>
    </form>
  );
}

export default AddEmployee;
