-- BD
CREATE DATABASE IF NOT EXISTS learning_app;
USE learning_app;

-- Niveles globales (TDAH)
CREATE TABLE levels (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  description TEXT,
  UNIQUE (name)
);

-- Usuarios
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(190) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (email)
);

-- Pruebas (globales)
CREATE TABLE assessments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  total_questions INT NOT NULL DEFAULT 10,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Preguntas de las pruebas
CREATE TABLE assessment_questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assessment_id INT NOT NULL,
  question_text TEXT NOT NULL,
  question_order INT NOT NULL,
  FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE
);

-- Opciones de respuesta para las preguntas
CREATE TABLE question_options (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question_id INT NOT NULL,
  option_text VARCHAR(255) NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  option_order INT NOT NULL,
  FOREIGN KEY (question_id) REFERENCES assessment_questions(id) ON DELETE CASCADE
);

-- Resultados de las pruebas por usuario (MÚLTIPLES INTENTOS)
CREATE TABLE user_assessments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  assessment_id INT NOT NULL,
  attempt_no INT NOT NULL DEFAULT 1,
  score INT NOT NULL, -- Puntuación de 1 a 5
  total_correct INT NOT NULL DEFAULT 0,
  total_questions INT NOT NULL,
  level_id INT NOT NULL,
  taken_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (assessment_id) REFERENCES assessments(id) ON DELETE CASCADE,
  FOREIGN KEY (level_id) REFERENCES levels(id),
  UNIQUE KEY unique_attempt (user_id, assessment_id, attempt_no)
);

-- Respuestas específicas del usuario en cada intento
CREATE TABLE user_assessment_answers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_assessment_id INT NOT NULL,
  question_id INT NOT NULL,
  selected_option_id INT,
  is_correct BOOLEAN NOT NULL,
  FOREIGN KEY (user_assessment_id) REFERENCES user_assessments(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES assessment_questions(id),
  FOREIGN KEY (selected_option_id) REFERENCES question_options(id)
);

-- Actividades de aprendizaje por nivel
CREATE TABLE activities (
  id INT AUTO_INCREMENT PRIMARY KEY,
  level_id INT NOT NULL,
  title VARCHAR(160) NOT NULL,
  description TEXT,
  activity_type ENUM('multiple_choice', 'true_false', 'matching', 'fill_blank') NOT NULL DEFAULT 'multiple_choice',
  estimated_minutes SMALLINT DEFAULT 15,
  points_reward INT DEFAULT 10,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (level_id) REFERENCES levels(id)
);

-- Preguntas de las actividades
CREATE TABLE activity_questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  activity_id INT NOT NULL,
  question_text TEXT NOT NULL,
  question_order INT NOT NULL,
  points_per_question INT DEFAULT 1,
  FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
);

-- Opciones de respuesta para actividades
CREATE TABLE activity_options (
  id INT AUTO_INCREMENT PRIMARY KEY,
  activity_question_id INT NOT NULL,
  option_text VARCHAR(255) NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  option_order INT NOT NULL,
  FOREIGN KEY (activity_question_id) REFERENCES activity_questions(id) ON DELETE CASCADE
);

-- Actividades asignadas al usuario (basadas en el último test)
CREATE TABLE user_activities (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  user_assessment_id INT NOT NULL, -- Referencia al intento específico
  activity_id INT NOT NULL,
  status ENUM('pending', 'in_progress', 'completed', 'failed') NOT NULL DEFAULT 'pending',
  correct_count INT NOT NULL DEFAULT 0,
  incorrect_count INT NOT NULL DEFAULT 0,
  total_questions INT NOT NULL DEFAULT 0,
  score_percentage DECIMAL(5,2) DEFAULT 0.00,
  started_at DATETIME NULL,
  completed_at DATETIME NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (user_assessment_id) REFERENCES user_assessments(id) ON DELETE CASCADE,
  FOREIGN KEY (activity_id) REFERENCES activities(id),
  UNIQUE KEY unique_user_activity (user_id, user_assessment_id, activity_id)
);

-- Respuestas del usuario en actividades
CREATE TABLE user_activity_answers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_activity_id INT NOT NULL,
  activity_question_id INT NOT NULL,
  selected_option_id INT,
  is_correct BOOLEAN NOT NULL,
  answered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_activity_id) REFERENCES user_activities(id) ON DELETE CASCADE,
  FOREIGN KEY (activity_question_id) REFERENCES activity_questions(id),
  FOREIGN KEY (selected_option_id) REFERENCES activity_options(id)
);

-- Progreso general del usuario
CREATE TABLE user_progress (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  current_level_id INT NOT NULL,
  total_points INT DEFAULT 0,
  activities_completed INT DEFAULT 0,
  assessments_taken INT DEFAULT 0,
  last_activity_at DATETIME NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (current_level_id) REFERENCES levels(id),
  UNIQUE KEY unique_user_progress (user_id)
);

-- Datos de ejemplo
USE learning_app;

-- Insertar niveles
INSERT INTO levels (name, description) VALUES 
('bajo', 'Nivel básico - Principiante'),
('medio', 'Nivel intermedio - En desarrollo'),
('alto', 'Nivel avanzado - Experto');

-- Insertar prueba de ejemplo
INSERT INTO assessments (name, description, total_questions) VALUES 
('TDAH - Prueba inicial', 'Cuestionario de evaluación inicial para determinar el nivel del usuario', 10);

-- Insertar preguntas de ejemplo para la prueba
INSERT INTO assessment_questions (assessment_id, question_text, question_order) VALUES
(1, '¿Con qué frecuencia tienes dificultad para mantener la atención en tareas que no son muy interesantes?', 1),
(1, '¿Con qué frecuencia te distraes fácilmente por estímulos externos?', 2),
(1, '¿Con qué frecuencia tienes problemas para organizar tareas y actividades?', 3),
(1, '¿Con qué frecuencia evitas o te resistes a tareas que requieren esfuerzo mental sostenido?', 4),
(1, '¿Con qué frecuencia pierdes cosas necesarias para tareas o actividades?', 5);

-- Insertar opciones para las preguntas (escala 1-5)
INSERT INTO question_options (question_id, option_text, is_correct, option_order) VALUES
-- Pregunta 1
(1, 'Nunca', FALSE, 1),
(1, 'Raramente', FALSE, 2),
(1, 'A veces', FALSE, 3),
(1, 'Frecuentemente', FALSE, 4),
(1, 'Muy frecuentemente', FALSE, 5),
-- Pregunta 2
(2, 'Nunca', FALSE, 1),
(2, 'Raramente', FALSE, 2),
(2, 'A veces', FALSE, 3),
(2, 'Frecuentemente', FALSE, 4),
(2, 'Muy frecuentemente', FALSE, 5),
-- Pregunta 3
(3, 'Nunca', FALSE, 1),
(3, 'Raramente', FALSE, 2),
(3, 'A veces', FALSE, 3),
(3, 'Frecuentemente', FALSE, 4),
(3, 'Muy frecuentemente', FALSE, 5),
-- Pregunta 4
(4, 'Nunca', FALSE, 1),
(4, 'Raramente', FALSE, 2),
(4, 'A veces', FALSE, 3),
(4, 'Frecuentemente', FALSE, 4),
(4, 'Muy frecuentemente', FALSE, 5),
-- Pregunta 5
(5, 'Nunca', FALSE, 1),
(5, 'Raramente', FALSE, 2),
(5, 'A veces', FALSE, 3),
(5, 'Frecuentemente', FALSE, 4),
(5, 'Muy frecuentemente', FALSE, 5);

-- Insertar actividades de ejemplo por nivel
INSERT INTO activities (level_id, title, description, activity_type, estimated_minutes, points_reward) VALUES
-- Actividades nivel bajo
(1, 'Concentración Básica', 'Ejercicios simples de atención y concentración', 'multiple_choice', 10, 5),
(1, 'Organización Simple', 'Aprende a organizar tareas básicas', 'multiple_choice', 15, 8),
-- Actividades nivel medio
(2, 'Gestión del Tiempo', 'Técnicas para manejar mejor el tiempo', 'multiple_choice', 20, 12),
(2, 'Memoria de Trabajo', 'Ejercicios para mejorar la memoria a corto plazo', 'multiple_choice', 25, 15),
-- Actividades nivel alto
(3, 'Planificación Avanzada', 'Estrategias complejas de planificación', 'multiple_choice', 30, 20),
(3, 'Control Ejecutivo', 'Desarrollo de habilidades ejecutivas', 'multiple_choice', 35, 25);

-- Insertar preguntas para actividades de ejemplo
INSERT INTO activity_questions (activity_id, question_text, question_order, points_per_question) VALUES
-- Actividad 1: Concentración Básica
(1, '¿Cuál es la mejor estrategia para mantener la atención en una tarea aburrida?', 1, 1),
(1, '¿Qué debes hacer cuando te distraes durante el estudio?', 2, 1),
(1, '¿Cuánto tiempo es recomendable estudiar sin descanso?', 3, 1),
-- Actividad 2: Organización Simple
(2, '¿Cuál es el primer paso para organizar tus tareas?', 1, 1),
(2, '¿Qué herramienta es más útil para recordar tareas importantes?', 2, 1),
(2, '¿Cómo debes priorizar tus actividades?', 3, 1);

-- Insertar opciones para actividades
INSERT INTO activity_options (activity_question_id, option_text, is_correct, option_order) VALUES
-- Pregunta 1 Actividad 1
(1, 'Tomar descansos regulares', TRUE, 1),
(1, 'Estudiar sin parar hasta terminar', FALSE, 2),
(1, 'Ignorar las distracciones', FALSE, 3),
(1, 'Cambiar de tarea constantemente', FALSE, 4),
-- Pregunta 2 Actividad 1
(2, 'Volver inmediatamente a la tarea', TRUE, 1),
(2, 'Tomar un descanso largo', FALSE, 2),
(2, 'Cambiar completamente de actividad', FALSE, 3),
(2, 'Ignorar la distracción', FALSE, 4),
-- Pregunta 3 Actividad 1
(3, '25-30 minutos', TRUE, 1),
(3, '2-3 horas', FALSE, 2),
(3, 'Todo el día', FALSE, 3),
(3, '5-10 minutos', FALSE, 4),
-- Pregunta 1 Actividad 2
(4, 'Hacer una lista de todas las tareas', TRUE, 1),
(4, 'Empezar la tarea más difícil', FALSE, 2),
(4, 'Dejar todo para el último momento', FALSE, 3),
(4, 'Ignorar las tareas pequeñas', FALSE, 4),
-- Pregunta 2 Actividad 2
(5, 'Una agenda o calendario', TRUE, 1),
(5, 'Confiar en la memoria', FALSE, 2),
(5, 'Preguntar a otros', FALSE, 3),
(5, 'No usar ninguna herramienta', FALSE, 4),
-- Pregunta 3 Actividad 2
(6, 'Por urgencia e importancia', TRUE, 1),
(6, 'Por orden alfabético', FALSE, 2),
(6, 'Por el tiempo que toman', FALSE, 3),
(6, 'Al azar', FALSE, 4);

-- Usuario de ejemplo
INSERT INTO users (name, email, password_hash) VALUES 
('Usuario Demo', 'demo@example.com', '$2b$10$demo.hash.for.testing.purposes');

-- Progreso inicial del usuario
INSERT INTO user_progress (user_id, current_level_id, total_points, activities_completed, assessments_taken) VALUES
(1, 1, 0, 0, 0);





