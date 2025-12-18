import type { Question } from "@/lib/types"

export const mockQuestions: Question[] = [
  {
    id: "q1",
    text: "What is the time complexity of searching in a balanced binary search tree?",
    options: ["O(1)", "O(log n)", "O(n)", "O(n²)"],
    category: "Data Structures",
  },
  {
    id: "q2",
    text: "Which hook is used for managing side effects in React?",
    options: ["useState", "useEffect", "useContext", "useReducer"],
    category: "React",
  },
  {
    id: "q3",
    text: "What does REST stand for?",
    options: [
      "Representational State Transfer",
      "Remote Execution Service Technology",
      "Reliable Endpoint Service Type",
      "Request State Transformer",
    ],
    category: "Web Development",
  },
  {
    id: "q4",
    text: "Which principle states that software entities should be open for extension but closed for modification?",
    options: ["Single Responsibility", "Open/Closed", "Liskov Substitution", "Interface Segregation"],
    category: "Software Design",
  },
  {
    id: "q5",
    text: "What is the purpose of a foreign key in a relational database?",
    options: [
      "To uniquely identify each row",
      "To establish relationships between tables",
      "To encrypt sensitive data",
      "To improve query performance",
    ],
    category: "Databases",
  },
  {
    id: "q6",
    text: "Which HTTP method is idempotent?",
    options: ["POST", "PATCH", "PUT", "None of the above"],
    category: "Web Development",
  },
  {
    id: "q7",
    text: "What is the main advantage of using TypeScript over JavaScript?",
    options: ["Faster runtime", "Static type checking", "Smaller bundle size", "Better browser support"],
    category: "TypeScript",
  },
  {
    id: "q8",
    text: "Which sorting algorithm has the best average-case time complexity?",
    options: ["Bubble Sort", "Selection Sort", "Merge Sort", "Insertion Sort"],
    category: "Algorithms",
  },
  {
    id: "q9",
    text: "What is the purpose of the virtual DOM in React?",
    options: [
      "To store application state",
      "To minimize direct DOM manipulation",
      "To handle routing",
      "To manage API calls",
    ],
    category: "React",
  },
  {
    id: "q10",
    text: "Which design pattern is used for creating a single instance of a class?",
    options: ["Factory", "Observer", "Singleton", "Decorator"],
    category: "Design Patterns",
  },
  {
    id: "q11",
    text: "What is the purpose of an index in a database?",
    options: [
      "To validate data integrity",
      "To speed up data retrieval",
      "To encrypt data at rest",
      "To compress storage",
    ],
    category: "Databases",
  },
  {
    id: "q12",
    text: "Which React hook would you use for expensive calculations that should be memoized?",
    options: ["useCallback", "useMemo", "useRef", "useEffect"],
    category: "React",
  },
  {
    id: "q13",
    text: "What is the main purpose of load balancing?",
    options: [
      "To encrypt traffic",
      "To distribute traffic across servers",
      "To cache responses",
      "To validate requests",
    ],
    category: "System Design",
  },
  {
    id: "q14",
    text: "Which git command is used to temporarily store uncommitted changes?",
    options: ["git save", "git stash", "git store", "git hold"],
    category: "Version Control",
  },
  {
    id: "q15",
    text: "What is the purpose of CORS in web development?",
    options: ["To compress resources", "To cache responses", "To control cross-origin requests", "To encrypt data"],
    category: "Web Security",
  },
]
