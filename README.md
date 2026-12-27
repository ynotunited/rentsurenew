# RentSure

A comprehensive rental platform with backend API and frontend web application.

For the invited online reviewer environment, see [DEPLOYMENT_PREVIEW.md](./DEPLOYMENT_PREVIEW.md).

## Project Structure

```
rentsure/
├── backend/           # NestJS/Express API (@rentsure/api)
├── frontend/          # React + Vite web app (@rentsure/web)
│   └── packages/
│       └── design-tokens/  # Shared design tokens (@rentsure/design-tokens)
├── package.json       # Root workspace configuration
└── README.md
```

## Getting Started

### Prerequisites

- Node.js >= 20.0.0
- npm >= 10.0.0
- PostgreSQL (for backend)

### Installation

```bash
# Install all dependencies
npm install

# Generate Prisma client
npm run prisma:gen

# Run database migrations
npm run prisma:migrate
```

### Development

```bash
# Start both backend and frontend concurrently
npm run dev

# Start only backend
npm run dev:backend

# Start only frontend
npm run dev:frontend
```

### Building

```bash
# Build all workspaces
npm run build

# Build only backend
npm run build:backend

# Build only frontend
npm run build:frontend
```

### Database Commands

```bash
# Run migrations
npm run prisma:migrate

# Push schema changes (development)
npm run db:push

# Open Prisma Studio
npm run db:studio
```

## Workspaces

### Backend (`@rentsure/api`)

- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: JWT-based
- **Port**: 3001 (default)

### Frontend (`@rentsure/web`)

- **Framework**: React 19 with TypeScript
- **Build Tool**: Vite 7
- **Styling**: Tailwind CSS 4
- **UI Components**: Radix UI + shadcn/ui patterns
- **State Management**: TanStack Query
- **Routing**: React Router 7

### Design Tokens (`@rentsure/design-tokens`)

Shared design tokens (colors, spacing, typography) used by the frontend.

## Environment Variables

### Backend

Copy `backend/.env.example` to `backend/.env` and configure:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/rentsure"
JWT_SECRET="your-jwt-secret"
PORT=3001
```

### Frontend

Copy `frontend/.env.example` to `frontend/.env` and configure:

```env
VITE_API_URL="http://localhost:3001"
```

## License

Private - RentSure Project
