# Sistema de Aprendizaje Adaptativo - Documentación Actualizada

## 🎯 **Nuevas Funcionalidades Implementadas**

### **1. Sistema de Calificaciones (1-5 puntos)**
- **Test de evaluación**: Los usuarios reciben una calificación de 1 a 5 puntos basada en su rendimiento
- **Cálculo automático**: 
  - 80-100% = 5 puntos
  - 60-79% = 4 puntos  
  - 40-59% = 3 puntos
  - 20-39% = 2 puntos
  - 0-19% = 1 punto

### **2. Actividades de Múltiples Opciones**
- **Preguntas estructuradas**: Cada actividad tiene preguntas con opciones de respuesta
- **Sistema de puntuación**: Cada pregunta puede tener diferentes puntos
- **Evaluación automática**: El sistema califica automáticamente las respuestas
- **Progreso detallado**: Seguimiento de respuestas correctas/incorrectas

### **3. Asignación Automática de Actividades**
- **Basada en nivel**: Las actividades se asignan según el nivel del test
- **Múltiples intentos**: Los usuarios pueden hacer varios intentos del test
- **Seguimiento por intento**: Cada intento tiene sus propias actividades asignadas

## 🗄️ **Nuevo Esquema de Base de Datos**

### **Tablas Principales**

#### **assessments** (Pruebas)
```sql
- id, name, description, total_questions, created_at
```

#### **assessment_questions** (Preguntas de las pruebas)
```sql
- id, assessment_id, question_text, question_order
```

#### **question_options** (Opciones de respuesta para pruebas)
```sql
- id, question_id, option_text, is_correct, option_order
```

#### **user_assessments** (Resultados de usuarios)
```sql
- id, user_id, assessment_id, attempt_no, score (1-5), 
  total_correct, total_questions, level_id, taken_at
```

#### **activities** (Actividades de aprendizaje)
```sql
- id, level_id, title, description, activity_type, 
  estimated_minutes, points_reward, created_at
```

#### **activity_questions** (Preguntas de actividades)
```sql
- id, activity_id, question_text, question_order, points_per_question
```

#### **activity_options** (Opciones de actividades)
```sql
- id, activity_question_id, option_text, is_correct, option_order
```

#### **user_activities** (Actividades asignadas)
```sql
- id, user_id, user_assessment_id, activity_id, status,
  correct_count, incorrect_count, total_questions, score_percentage,
  started_at, completed_at
```

## 🚀 **API Endpoints Actualizados**

### **Test TDAH** (`/api/test/`)

#### **GET /api/test/questions**
Obtiene las preguntas del test TDAH
```json
{
  "testId": 1,
  "testName": "Test TDAH",
  "totalQuestions": 5,
  "questions": [
    {
      "id": 1,
      "question_text": "¿Con qué frecuencia tienes dificultad para mantener la atención?",
      "question_order": 1,
      "options": [
        {"id": 1, "option_text": "Nunca", "option_order": 1},
        {"id": 2, "option_text": "Raramente", "option_order": 2},
        {"id": 3, "option_text": "A veces", "option_order": 3},
        {"id": 4, "option_text": "Frecuentemente", "option_order": 4},
        {"id": 5, "option_text": "Muy frecuentemente", "option_order": 5}
      ]
    }
  ]
}
```

#### **POST /api/test/submit**
Envía las respuestas del test TDAH
```json
{
  "answers": [
    {"questionId": 1, "selectedOptionId": 3},
    {"questionId": 2, "selectedOptionId": 4}
  ],
  "levelName": "medio"
}
```

**Respuesta:**
```json
{
  "userAssessmentId": 1,
  "attempt": 1,
  "score": 4,
  "totalCorrect": 8,
  "totalQuestions": 10,
  "levelId": 2,
  "levelName": "medio",
  "message": "Test completado exitosamente"
}
```

#### **GET /api/test/results**
Obtiene los resultados del test TDAH del usuario
```json
{
  "testId": 1,
  "testName": "Test TDAH",
  "attempts": [
    {
      "id": 1,
      "attempt_no": 1,
      "score": 4,
      "total_correct": 8,
      "total_questions": 10,
      "level_name": "medio",
      "taken_at": "2024-01-15T10:30:00Z",
      "percentage": 80.00
    }
  ],
  "statistics": {
    "total_attempts": 1,
    "average_score": 4.0,
    "best_score": 4,
    "worst_score": 4
  },
  "currentActivities": [...],
  "totalAttempts": 1
}
```

### **Módulos** (`/api/modules/`)

#### **GET /api/modules**
Obtiene todos los módulos disponibles agrupados por nivel
```json
{
  "totalModules": 6,
  "modulesByLevel": {
    "bajo": {
      "levelId": 1,
      "levelName": "bajo",
      "levelDescription": "Nivel básico - Principiante",
      "modules": [
        {
          "id": 1,
          "title": "Concentración Básica",
          "description": "Ejercicios simples de atención",
          "activityType": "multiple_choice",
          "estimatedMinutes": 10,
          "pointsReward": 5,
          "questionCount": 3,
          "createdAt": "2024-01-15T10:00:00Z"
        }
      ]
    }
  },
  "levels": ["bajo", "medio", "alto"]
}
```

#### **GET /api/modules/:id/content**
Obtiene el contenido específico de un módulo
```json
{
  "module": {
    "id": 1,
    "title": "Concentración Básica",
    "description": "Ejercicios simples de atención",
    "activityType": "multiple_choice",
    "estimatedMinutes": 10,
    "pointsReward": 5,
    "levelName": "bajo",
    "levelId": 1,
    "totalQuestions": 3
  },
  "content": {
    "questions": [
      {
        "id": 1,
        "question_text": "¿Cuál es la mejor estrategia para mantener la atención?",
        "question_order": 1,
        "points_per_question": 1,
        "options": [
          {"id": 1, "option_text": "Tomar descansos regulares", "option_order": 1},
          {"id": 2, "option_text": "Estudiar sin parar", "option_order": 2}
        ]
      }
    ],
    "totalQuestions": 3,
    "totalPoints": 3
  },
  "userProgress": {
    "user_activity_id": 1,
    "status": "pending",
    "correct_count": 0,
    "incorrect_count": 0,
    "total_questions": 3,
    "score_percentage": 0.00
  },
  "canStart": true,
  "canContinue": false,
  "isCompleted": false
}
```

#### **POST /api/modules/:id/start**
Inicia un módulo
```json
{
  "started": true,
  "userActivityId": 1,
  "message": "Módulo iniciado exitosamente"
}
```

#### **POST /api/modules/:id/submit**
Envía las respuestas de un módulo
```json
{
  "answers": [
    {"questionId": 1, "selectedOptionId": 1},
    {"questionId": 2, "selectedOptionId": 3}
  ]
}
```

**Respuesta:**
```json
{
  "completed": true,
  "status": "completed",
  "correctCount": 2,
  "incorrectCount": 0,
  "scorePercentage": 100.0,
  "totalQuestions": 2,
  "message": "¡Módulo completado exitosamente!"
}
```

### **Administración** (`/api/admin/`)

#### **GET /api/admin/stats**
Obtiene estadísticas generales del sistema
```json
{
  "overview": {
    "totalUsers": 150,
    "newUsersWeek": 25,
    "newUsersMonth": 89,
    "totalAssessments": 200,
    "averageTestScore": 3.5,
    "totalActivities": 450,
    "completedActivities": 320
  },
  "testStatistics": {
    "totalAssessments": 200,
    "averageScore": 3.5,
    "highScores": 120,
    "lowScores": 30
  },
  "activityStatistics": {
    "totalActivities": 450,
    "completedActivities": 320,
    "inProgressActivities": 80,
    "pendingActivities": 50,
    "averageCompletionScore": 75.5
  },
  "levelStatistics": [
    {
      "level_name": "bajo",
      "users_in_level": 45,
      "average_score": 3.2,
      "total_attempts": 67
    }
  ],
  "popularActivities": [
    {
      "title": "Concentración Básica",
      "activity_type": "multiple_choice",
      "level_name": "bajo",
      "total_attempts": 89,
      "completed_attempts": 67,
      "average_score": 78.5
    }
  ],
  "recentActivity": [
    {
      "type": "user_registration",
      "user_name": "Juan Pérez",
      "email": "juan@example.com",
      "timestamp": "2024-01-15T10:30:00Z"
    }
  ]
}
```

#### **GET /api/admin/users**
Lista de usuarios con estadísticas (con paginación y filtros)
```json
{
  "users": [
    {
      "id": 1,
      "name": "Juan Pérez",
      "email": "juan@example.com",
      "created_at": "2024-01-15T10:00:00Z",
      "current_level": "medio",
      "total_points": 150,
      "activities_completed": 8,
      "assessments_taken": 2,
      "total_test_attempts": 2,
      "average_test_score": 4.0,
      "completed_activities_count": 8,
      "total_activities_assigned": 10
    }
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 5,
    "totalUsers": 150,
    "limit": 20
  },
  "filters": {
    "levels": [
      {"id": 1, "name": "bajo"},
      {"id": 2, "name": "medio"},
      {"id": 3, "name": "alto"}
    ],
    "currentSearch": "",
    "currentLevel": ""
  }
}
```

#### **GET /api/admin/users/:id**
Detalles específicos de un usuario
```json
{
  "user": {
    "id": 1,
    "name": "Juan Pérez",
    "email": "juan@example.com",
    "current_level": "medio",
    "total_points": 150,
    "activities_completed": 8,
    "assessments_taken": 2
  },
  "testHistory": [
    {
      "id": 1,
      "attempt_no": 1,
      "score": 4,
      "total_correct": 8,
      "total_questions": 10,
      "level_name": "medio",
      "taken_at": "2024-01-15T10:30:00Z",
      "percentage": 80.00
    }
  ],
  "activityHistory": [
    {
      "user_activity_id": 1,
      "title": "Concentración Básica",
      "status": "completed",
      "correct_count": 3,
      "incorrect_count": 0,
      "score_percentage": 100.0,
      "completed_at": "2024-01-15T11:00:00Z"
    }
  ],
  "progressStats": {
    "total_activities": 10,
    "completed_activities": 8,
    "in_progress_activities": 1,
    "pending_activities": 1,
    "average_score": 85.5
  }
}
```

#### **POST /api/admin/users/:id/assign-activity**
Asigna una actividad específica a un usuario
```json
{
  "activityId": 1,
  "userAssessmentId": 5  // opcional
}
```

**Respuesta:**
```json
{
  "message": "Actividad asignada exitosamente",
  "userId": 1,
  "activityId": 1,
  "userAssessmentId": 5
}
```

### **Assessments (Pruebas)**

#### **GET /api/assessments**
Obtiene todas las pruebas disponibles
```json
{
  "id": 1,
  "name": "TDAH - Prueba inicial",
  "description": "Cuestionario de evaluación inicial",
  "total_questions": 10
}
```

#### **GET /api/assessments/:id/questions**
Obtiene las preguntas de una prueba específica
```json
[
  {
    "id": 1,
    "question_text": "¿Con qué frecuencia tienes dificultad para mantener la atención?",
    "question_order": 1,
    "options": [
      {"id": 1, "option_text": "Nunca", "option_order": 1},
      {"id": 2, "option_text": "Raramente", "option_order": 2},
      {"id": 3, "option_text": "A veces", "option_order": 3},
      {"id": 4, "option_text": "Frecuentemente", "option_order": 4},
      {"id": 5, "option_text": "Muy frecuentemente", "option_order": 5}
    ]
  }
]
```

#### **POST /api/assessments/submit**
Envía las respuestas del test
```json
{
  "assessmentId": 1,
  "answers": [
    {"questionId": 1, "selectedOptionId": 3},
    {"questionId": 2, "selectedOptionId": 4}
  ],
  "levelName": "medio"
}
```

**Respuesta:**
```json
{
  "userAssessmentId": 1,
  "attempt": 1,
  "score": 4,
  "totalCorrect": 8,
  "totalQuestions": 10,
  "levelId": 2
}
```

### **Activities (Actividades)**

#### **GET /api/activities**
Obtiene todas las actividades con información detallada
```json
{
  "id": 1,
  "title": "Concentración Básica",
  "description": "Ejercicios simples de atención",
  "activity_type": "multiple_choice",
  "estimated_minutes": 10,
  "points_reward": 5,
  "level_name": "bajo",
  "level_id": 1,
  "question_count": 3
}
```

#### **POST /api/activities** (ADMIN)
Crea una nueva actividad
```json
{
  "title": "Nueva Actividad",
  "description": "Descripción de la actividad",
  "levelId": 1,
  "activityType": "multiple_choice",
  "estimatedMinutes": 15,
  "pointsReward": 10,
  "questions": [
    {
      "questionText": "¿Cuál es la mejor estrategia?",
      "pointsPerQuestion": 1,
      "options": [
        {"optionText": "Opción A", "isCorrect": true},
        {"optionText": "Opción B", "isCorrect": false},
        {"optionText": "Opción C", "isCorrect": false}
      ]
    }
  ]
}
```

#### **POST /api/activities/:id/assign** (ADMIN)
Asigna una actividad a usuarios específicos
```json
{
  "userIds": [1, 2, 3],
  "userAssessmentId": 5  // opcional
}
```

### **Tasks (Tareas del Usuario)**

#### **GET /api/tasks/me**
Obtiene las actividades asignadas al usuario actual
```json
{
  "user_activity_id": 1,
  "activity_title": "Concentración Básica",
  "description": "Ejercicios simples de atención",
  "activity_type": "multiple_choice",
  "estimated_minutes": 10,
  "points_reward": 5,
  "status": "pending",
  "correct_count": 0,
  "incorrect_count": 0,
  "total_questions": 3,
  "score_percentage": 0.00,
  "progress_ratio": 0.0000
}
```

#### **GET /api/tasks/activity/:activityId/questions**
Obtiene las preguntas de una actividad específica
```json
[
  {
    "id": 1,
    "question_text": "¿Cuál es la mejor estrategia para mantener la atención?",
    "question_order": 1,
    "points_per_question": 1,
    "options": [
      {"id": 1, "option_text": "Tomar descansos regulares", "option_order": 1},
      {"id": 2, "option_text": "Estudiar sin parar", "option_order": 2}
    ]
  }
]
```

#### **POST /api/tasks/activity/:activityId/start**
Inicia una actividad
```json
{
  "started": true,
  "userActivityId": 1
}
```

#### **POST /api/tasks/activity/:activityId/submit**
Envía las respuestas de una actividad
```json
{
  "answers": [
    {"questionId": 1, "selectedOptionId": 1},
    {"questionId": 2, "selectedOptionId": 3}
  ]
}
```

**Respuesta:**
```json
{
  "completed": true,
  "status": "completed",
  "correctCount": 2,
  "incorrectCount": 0,
  "scorePercentage": 100.0,
  "totalQuestions": 2
}
```

## 📊 **Flujo de Trabajo Completo**

### **1. Usuario toma el test**
1. Usuario accede a `/api/test/questions`
2. Responde las preguntas
3. Envía respuestas con `POST /api/test/submit`
4. Recibe calificación de 1-5 puntos
5. Se le asignan actividades automáticamente según su nivel

### **2. Usuario realiza actividades**
1. Ve sus actividades asignadas con `GET /api/tasks/me`
2. Inicia una actividad con `POST /api/tasks/activity/:id/start`
3. Obtiene preguntas con `GET /api/tasks/activity/:id/questions`
4. Responde y envía con `POST /api/tasks/activity/:id/submit`
5. Recibe feedback inmediato y puntos

### **3. Usuario accede a módulos**
1. Ve módulos disponibles con `GET /api/modules`
2. Accede a contenido específico con `GET /api/modules/:id/content`
3. Inicia módulo con `POST /api/modules/:id/start`
4. Completa módulo con `POST /api/modules/:id/submit`

### **4. Administrador gestiona**
1. Ve estadísticas con `GET /api/admin/stats`
2. Gestiona usuarios con `GET /api/admin/users`
3. Crea actividades con `POST /api/activities`
4. Asigna actividades con `POST /api/activities/:id/assign`

## 🎨 **Ejemplos de Uso**

### **Crear una Actividad Completa**
```javascript
const nuevaActividad = {
  title: "Gestión del Tiempo Avanzada",
  description: "Aprende técnicas avanzadas de gestión del tiempo",
  levelId: 3, // nivel alto
  activityType: "multiple_choice",
  estimatedMinutes: 25,
  pointsReward: 15,
  questions: [
    {
      questionText: "¿Cuál es el primer paso en la técnica Pomodoro?",
      pointsPerQuestion: 2,
      options: [
        { optionText: "Establecer un temporizador de 25 minutos", isCorrect: true },
        { optionText: "Hacer una lista de tareas", isCorrect: false },
        { optionText: "Tomar un descanso", isCorrect: false },
        { optionText: "Revisar el progreso", isCorrect: false }
      ]
    },
    {
      questionText: "¿Cuántos minutos dura un pomodoro?",
      pointsPerQuestion: 1,
      options: [
        { optionText: "15 minutos", isCorrect: false },
        { optionText: "20 minutos", isCorrect: false },
        { optionText: "25 minutos", isCorrect: true },
        { optionText: "30 minutos", isCorrect: false }
      ]
    }
  ]
};

fetch('/api/activities', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(nuevaActividad)
});
```

### **Asignar Actividad a Usuarios**
```javascript
const asignacion = {
  userIds: [1, 2, 3, 4, 5],
  userAssessmentId: 10 // opcional, si no se especifica usa el último
};

fetch('/api/activities/1/assign', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(asignacion)
});
```

### **Tomar el Test TDAH**
```javascript
// 1. Obtener preguntas
const questions = await fetch('/api/test/questions').then(r => r.json());

// 2. Enviar respuestas
const testResult = await fetch('/api/test/submit', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    answers: [
      { questionId: 1, selectedOptionId: 3 },
      { questionId: 2, selectedOptionId: 4 }
    ],
    levelName: 'medio'
  })
}).then(r => r.json());

console.log(`Test completado con calificación: ${testResult.score}/5`);
```

### **Acceder a Módulos**
```javascript
// 1. Ver módulos disponibles
const modules = await fetch('/api/modules').then(r => r.json());

// 2. Obtener contenido de un módulo
const moduleContent = await fetch('/api/modules/1/content').then(r => r.json());

// 3. Iniciar módulo
await fetch('/api/modules/1/start', { method: 'POST' });

// 4. Completar módulo
const result = await fetch('/api/modules/1/submit', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    answers: [
      { questionId: 1, selectedOptionId: 1 },
      { questionId: 2, selectedOptionId: 3 }
    ]
  })
}).then(r => r.json());
```

## 🔧 **Configuración Inicial**

### **1. Ejecutar el nuevo esquema SQL**
```bash
mysql -u usuario -p < Friendly_learning.sql
```

### **2. Verificar la conexión a la base de datos**
```bash
npm run dev
curl http://localhost:3000/api/health
```

### **3. Probar endpoints básicos**
```bash
# Obtener niveles
curl http://localhost:3000/api/levels

# Obtener actividades
curl http://localhost:3000/api/activities

# Obtener assessments
curl http://localhost:3000/api/assessments

# Obtener módulos
curl http://localhost:3000/api/modules

# Obtener estadísticas de admin
curl http://localhost:3000/api/admin/stats
```

## 📈 **Métricas y Seguimiento**

### **Progreso del Usuario**
- **Puntos totales**: Acumulados por completar actividades
- **Actividades completadas**: Contador de actividades terminadas
- **Tests realizados**: Número de evaluaciones tomadas
- **Nivel actual**: Basado en el último test

### **Estadísticas de Actividades**
- **Tasa de aprobación**: Porcentaje de usuarios que completan exitosamente
- **Tiempo promedio**: Tiempo que tardan en completar
- **Preguntas más difíciles**: Basado en tasa de aciertos

### **Estadísticas de Administración**
- **Usuarios activos**: Nuevos registros por semana/mes
- **Rendimiento por nivel**: Distribución de usuarios por nivel
- **Actividades populares**: Módulos más utilizados
- **Actividad reciente**: Últimas acciones del sistema

## 🚨 **Consideraciones Importantes**

1. **Autenticación**: Todas las rutas protegidas requieren `X-User-Id` header
2. **Transacciones**: Las operaciones críticas usan transacciones de base de datos
3. **Validación**: Se valida la entrada en todos los endpoints
4. **Integridad**: No se pueden eliminar actividades asignadas a usuarios
5. **Escalabilidad**: El sistema soporta múltiples intentos y usuarios
6. **Paginación**: Los endpoints de admin incluyen paginación para grandes volúmenes
7. **Filtros**: Búsqueda y filtrado en endpoints de administración

---

**¡El sistema está completamente integrado y listo para usar!** 🎉
