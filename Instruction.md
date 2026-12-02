# 📚 Carrefour BackEnd JavaScript SQL Kata

Version: 1.1

> This is a hands-on coding exercise designed to be completed within a limited timeframe.
> Its primary goal is to facilitate discussion during a potential future interview.
> We recommend allocating no more than 3 hours to this exercise, even if you're unable to fully complete the mandatory section.

## 📄 Instructions

This exercise contains a mandatory part, the [Minimum Valuable Product](#-mvp).
🚨 MVP implementation should contain business logic; it is not just a handoff solution!

It's important to note that stories do not come with acceptance criteria; it's your responsibility to define them based on your functional analysis and understanding.
🚨 You must demonstrate that your solution meets the requirements outlined in the MVP.

Additionally, you have the opportunity to incorporate [Bonus Features](#-bonus-features) to demonstrate your ability to stand out and make the most of any remaining time.

**If you find yourself lacking certain information, please make a decision and ensure that your chosen approach remains consistent.**

Other requirements: - 

### ⛓️ Technical Requirements

- Node.js 18+
- PostgreSQL database
- `README.md` file — _detail any intricacies within your implementation and provide instructions for launching your project_.
- Code organization showcasing separation of concerns
- SQL query optimization (explain your query design choices)
- JWT-based authentication for API endpoints
- Error handling middleware

### 📦 Delivery & Submission Guidelines

1. Clone this GitLab repository
2. Implement your solution
3. Push your changes to the repository
4. Make sure your repository includes:
   - All source code
   - SQL scripts for database setup
   - Tests
   - README.md with setup instructions and explanation of your approach
   - Any documentation you've created

### 📝 Evaluation

**There is no single "correct" way to approach this exercise.**
We are interested in your implementation choices, your techniques, code architecture, and adherence to constraints.
The provided code must be **your own work**. You will be challenged on your implementation choices during the debrief interview.
_Please also pay attention to the size of your commits and their messages._



## 💻 Exercise

### 🚨 MVP

The Digital Factory Merchandise team at Carrefour needs a backend service to manage dynamic pricing rules for products in their e-commerce platform.

#### User Story 1

> As a pricing manager, I need an API that allows me to create, retrieve, update and delete pricing rules for products so that I can dynamically adjust prices based on business needs (percentage discount, fixed amount discount, buy-one-get-one).

#### User Story 2

> As a data analyst, I need access to SQL views and reports that show the effectiveness of different pricing rules so that I can analyze which rules generate the most sales.

#### Technical Requirements

1. Create a RESTful API with Node.js and Express
2. Implement Clean Architecture principles with clear separation of:
   - Domain layer (entities, use cases)
   - Application layer (controllers)
   - Infrastructure layer (database, external services)
3. Include comprehensive tests (unit, integration)
4. Implement proper error handling
5. Implement SQL database integration (PostgreSQL)
6. Write complex SQL queries directly (without ORM)
7. Include API documentation (Swagger/OpenAPI)

### ✨ Bonus Features

#### Business Bonus Features

- Implement time-based pricing rules (e.g., happy hour discounts, weekend pricing)
- Add support for customer segment-specific pricing (e.g., loyalty program members get additional discounts)
- Implement rule prioritization and conflict resolution when multiple rules apply to the same product

#### Technical Bonus Features

- Add a simple frontend interface to manage pricing rules
- Implement advanced SQL features such as stored procedures, triggers, or materialized views
- Add authentication and authorization for different user roles
- Set up logging for auditing purposes
- Implement performance optimization techniques (caching, SQL query optimization)
- Include Docker configuration for containerization
- Create a data migration strategy
- Implement BigQuery integration for analytics