// server/routes/modules.js
const { Router } = require('express');
const { pool } = require('../data/database');
const { requireAuth } = require('../middleware/auth');
const router = Router();

// GET /api/modules - Obtener todos los módulos disponibles
router.get('/', async (req, res, next) => {
  try {
    const [modules] = await pool.query(`
      SELECT 
        a.id,
        a.title,
        a.description,
        a.activity_type,
        a.estimated_minutes,
        a.points_reward,
        l.name as level_name,
        l.id as level_id,
        l.description as level_description,
        (SELECT COUNT(*) FROM activity_questions WHERE activity_id = a.id) as question_count,
        a.created_at
      FROM activities a
      JOIN levels l ON l.id = a.level_id
      ORDER BY l.id, a.id
    `);
    
    // Agrupar por nivel
    const modulesByLevel = modules.reduce((acc, module) => {
      const levelName = module.level_name;
      if (!acc[levelName]) {
        acc[levelName] = {
          levelId: module.level_id,
          levelName: levelName,
          levelDescription: module.level_description,
          modules: []
        };
      }
      acc[levelName].modules.push({
        id: module.id,
        title: module.title,
        description: module.description,
        activityType: module.activity_type,
        estimatedMinutes: module.estimated_minutes,
        pointsReward: module.points_reward,
        questionCount: module.question_count,
        createdAt: module.created_at
      });
      return acc;
    }, {});
    
    res.json({
      totalModules: modules.length,
      modulesByLevel: modulesByLevel,
      levels: Object.keys(modulesByLevel)
    });
  } catch (e) { next(e); }
});

// GET /api/modules/:id/content - Obtener contenido específico de un módulo
router.get('/:id/content', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;
    
    // Obtener información del módulo
    const [modules] = await pool.query(`
      SELECT 
        a.id,
        a.title,
        a.description,
        a.activity_type,
        a.estimated_minutes,
        a.points_reward,
        l.name as level_name,
        l.id as level_id,
        a.created_at
      FROM activities a
      JOIN levels l ON l.id = a.level_id
      WHERE a.id = ?
    `, [id]);
    
    if (!modules.length) {
      return res.status(404).json({ error: 'Módulo no encontrado' });
    }
    
    const module = modules[0];
    
    // Obtener preguntas del módulo
    const [questions] = await pool.query(`
      SELECT 
        aq.id,
        aq.question_text,
        aq.question_order,
        aq.points_per_question,
        JSON_ARRAYAGG(
          JSON_OBJECT(
            'id', ao.id,
            'option_text', ao.option_text,
            'option_order', ao.option_order
          )
        ) as options
      FROM activity_questions aq
      LEFT JOIN activity_options ao ON aq.id = ao.activity_question_id
      WHERE aq.activity_id = ?
      GROUP BY aq.id
      ORDER BY aq.question_order
    `, [id]);
    
    // Verificar si el usuario tiene acceso a este módulo
    const [userAccess] = await pool.query(`
      SELECT 
        ua.id as user_activity_id,
        ua.status,
        ua.correct_count,
        ua.incorrect_count,
        ua.total_questions,
        ua.score_percentage,
        ua.started_at,
        ua.completed_at
      FROM user_activities ua
      WHERE ua.user_id = ? AND ua.activity_id = ?
      ORDER BY ua.id DESC
      LIMIT 1
    `, [userId, id]);
    
    // Obtener progreso del usuario en este módulo
    let userProgress = null;
    if (userAccess.length > 0) {
      userProgress = userAccess[0];
    }
    
    // Obtener estadísticas del módulo (si el usuario lo ha completado)
    let moduleStats = null;
    if (userProgress && userProgress.completed_at) {
      const [stats] = await pool.query(`
        SELECT 
          COUNT(*) as total_attempts,
          AVG(score_percentage) as average_score,
          MAX(score_percentage) as best_score,
          MIN(score_percentage) as worst_score
        FROM user_activities 
        WHERE user_id = ? AND activity_id = ?
      `, [userId, id]);
      
      if (stats.length > 0) {
        moduleStats = stats[0];
      }
    }
    
    res.json({
      module: {
        id: module.id,
        title: module.title,
        description: module.description,
        activityType: module.activity_type,
        estimatedMinutes: module.estimated_minutes,
        pointsReward: module.points_reward,
        levelName: module.level_name,
        levelId: module.level_id,
        createdAt: module.created_at,
        totalQuestions: questions.length
      },
      content: {
        questions: questions,
        totalQuestions: questions.length,
        totalPoints: questions.reduce((sum, q) => sum + q.points_per_question, 0)
      },
      userProgress: userProgress,
      moduleStats: moduleStats,
      canStart: !userProgress || userProgress.status === 'pending',
      canContinue: userProgress && userProgress.status === 'in_progress',
      isCompleted: userProgress && userProgress.status === 'completed'
    });
  } catch (e) { next(e); }
});

// POST /api/modules/:id/start - Iniciar un módulo
router.post('/:id/start', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    const userId = req.user.id;

    // Verificar que el módulo existe
    const [modules] = await pool.query(
      'SELECT id FROM activities WHERE id = ?',
      [id]
    );

    if (!modules.length) {
      return res.status(404).json({ error: 'Módulo no encontrado' });
    }

    // Verificar que el usuario tiene acceso al módulo
    const [userActivity] = await pool.query(
      'SELECT id, status FROM user_activities WHERE user_id=? AND activity_id=? ORDER BY id DESC LIMIT 1',
      [userId, id]
    );

    if (!userActivity.length) {
      return res.status(403).json({ error: 'No tienes acceso a este módulo. Completa el test TDAH primero.' });
    }

    if (userActivity[0].status === 'in_progress') {
      return res.status(400).json({ error: 'El módulo ya está en progreso' });
    }

    if (userActivity[0].status === 'completed') {
      return res.status(400).json({ error: 'El módulo ya ha sido completado' });
    }

    // Iniciar el módulo
    await pool.query(
      'UPDATE user_activities SET status="in_progress", started_at=CURRENT_TIMESTAMP WHERE id=?',
      [userActivity[0].id]
    );

    res.json({ 
      started: true, 
      userActivityId: userActivity[0].id,
      message: 'Módulo iniciado exitosamente'
    });
  } catch (e) { next(e); }
});

// POST /api/modules/:id/submit - Enviar respuestas de un módulo
router.post('/:id/submit', requireAuth, async (req, res, next) => {
  const conn = await pool.getConnection();
  try {
    const { id } = req.params;
    const { answers } = req.body; // Array de { questionId, selectedOptionId }
    const userId = req.user.id;

    if (!answers || !Array.isArray(answers)) {
      return res.status(400).json({ error: 'answers es requerido y debe ser un array' });
    }

    // Verificar que el módulo está en progreso
    const [userActivity] = await conn.query(
      'SELECT id, total_questions FROM user_activities WHERE user_id=? AND activity_id=? AND status="in_progress" LIMIT 1',
      [userId, id]
    );

    if (!userActivity.length) {
      return res.status(404).json({ error: 'Módulo no encontrado o no iniciado' });
    }

    await conn.beginTransaction();

    let correctCount = 0;
    let incorrectCount = 0;

    // Procesar cada respuesta
    for (const answer of answers) {
      const [correctOption] = await conn.query(
        'SELECT id FROM activity_options WHERE activity_question_id=? AND is_correct=TRUE',
        [answer.questionId]
      );
      
      const isCorrect = correctOption.length && correctOption[0].id === answer.selectedOptionId;
      
      if (isCorrect) {
        correctCount++;
      } else {
        incorrectCount++;
      }

      // Guardar la respuesta del usuario
      await conn.query(
        'INSERT INTO user_activity_answers (user_activity_id, activity_question_id, selected_option_id, is_correct) VALUES (?, ?, ?, ?)',
        [userActivity[0].id, answer.questionId, answer.selectedOptionId, isCorrect]
      );
    }

    // Calcular porcentaje de aciertos
    const totalQuestions = userActivity[0].total_questions;
    const scorePercentage = totalQuestions > 0 ? (correctCount / totalQuestions) * 100 : 0;
    
    // Determinar si pasó (60% o más)
    const status = scorePercentage >= 60 ? 'completed' : 'failed';

    // Actualizar la actividad del usuario
    await conn.query(
      `UPDATE user_activities 
       SET status=?, correct_count=?, incorrect_count=?, score_percentage=?, completed_at=CURRENT_TIMESTAMP 
       WHERE id=?`,
      [status, correctCount, incorrectCount, scorePercentage, userActivity[0].id]
    );

    // Actualizar progreso del usuario si completó exitosamente
    if (status === 'completed') {
      const [activity] = await conn.query(
        'SELECT points_reward FROM activities WHERE id=?',
        [id]
      );
      
      if (activity.length) {
        await conn.query(`
          UPDATE user_progress 
          SET total_points = total_points + ?, 
              activities_completed = activities_completed + 1,
              last_activity_at = CURRENT_TIMESTAMP,
              updated_at = CURRENT_TIMESTAMP
          WHERE user_id = ?
        `, [activity[0].points_reward, userId]);
      }
    }

    await conn.commit();
    res.json({ 
      completed: true, 
      status: status,
      correctCount: correctCount,
      incorrectCount: incorrectCount,
      scorePercentage: scorePercentage,
      totalQuestions: totalQuestions,
      message: status === 'completed' ? '¡Módulo completado exitosamente!' : 'Módulo no superado. Puedes intentarlo de nuevo.'
    });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

module.exports = router;
