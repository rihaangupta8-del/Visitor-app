import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";

function AnalyticsChart({
  visitors,
}) {

  // =========================
  // ROLE DATA
  // =========================

  const roleData = [
    {
      name: "Visitors",

      value: visitors.filter(
        (v) =>
          v.role ===
          "visitor"
      ).length,
    },

    {
      name: "Vendors",

      value: visitors.filter(
        (v) =>
          v.role ===
          "vendor"
      ).length,
    },

    {
      name: "Candidates",

      value: visitors.filter(
        (v) =>
          v.role ===
          "candidate"
      ).length,
    },
  ];

  // =========================
  // EMPLOYEE DATA
  // =========================

  const employeeCount = {};

  visitors.forEach((v) => {
    const person =
      v.meetPerson ||
      "Unknown";

    employeeCount[person] =
      (employeeCount[
        person
      ] || 0) + 1;
  });

  const employeeData =
    Object.keys(
      employeeCount
    ).map((key) => ({
      name: key,

      visitors:
        employeeCount[key],
    }));

  // =========================
  // COLORS
  // =========================

  const COLORS = [
    "#06b6d4",

    "#3b82f6",

    "#8b5cf6",
  ];

  // =========================
  // RENDER
  // =========================

  return (
    <div style={styles.container}>

      {/* PIE CHART */}

      <div style={styles.chartCard}>

        <h2>
          Visitor Types
        </h2>

        <ResponsiveContainer
          width="100%"
          height={300}
        >

          <PieChart>

            <Pie
              data={roleData}
              dataKey="value"
              outerRadius={100}
              label
            >

              {roleData.map(
                (
                  entry,
                  index
                ) => (
                  <Cell
                    key={index}
                    fill={
                      COLORS[
                        index %
                          COLORS.length
                      ]
                    }
                  />
                )
              )}

            </Pie>

            <Tooltip />

          </PieChart>

        </ResponsiveContainer>

      </div>

      {/* BAR CHART */}

      <div style={styles.chartCard}>

        <h2>
          Most Visited Employees
        </h2>

        <ResponsiveContainer
          width="100%"
          height={300}
        >

          <BarChart
            data={employeeData}
          >

            <CartesianGrid
              strokeDasharray="3 3"
            />

            <XAxis
              dataKey="name"
            />

            <YAxis />

            <Tooltip />

            <Legend />

            <Bar
              dataKey="visitors"
              fill="#06b6d4"
            />

          </BarChart>

        </ResponsiveContainer>

      </div>

    </div>
  );
}

// =========================
// STYLES
// =========================

const styles = {
  container: {
    display: "grid",

    gridTemplateColumns:
      "repeat(auto-fit,minmax(350px,1fr))",

    gap: "25px",

    marginBottom: "35px",
  },

  chartCard: {
    background:
      "rgba(255,255,255,0.06)",

    padding: "25px",

    borderRadius: "22px",

    backdropFilter:
      "blur(10px)",

    color: "white",
  },
};

export default AnalyticsChart;