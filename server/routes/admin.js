// server/routes/admin.js
const { Router } = require('express');
const { pool } = require('../data/database');
const { requireAuth } = require('../middleware/auth');
const router = Router();

// Middleware para verificar si es admin (puedes implementar lógica de roles más adelante)
const requireAdmin = (req, res, next) => {
  // Por ahora, cualquier usuario autenticado puede acceder a admin
  // En el futuro, puedes agregar verificación de roles
  requireAuth(req, res, next);
};

// GET /api/admin/stats - Estadísticas generales del sistema
router.get('/stats', requireAdmin, async (req, res, next) => {
  try {
    // Estadísticas de usuarios
    const [userStats] = await pool.query(`
      SELECT 
        COUNT(*) as total_users,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY) THEN 1 END) as new_users_week,
        COUNT(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN 1 END) as new_users_month
      FROM users
    `);

    // Estadísticas de tests
    const [testStats] = await pool.query(`
      SELECT 
        COUNT(*) as total_assessments,
        AVG(score) as average_score,
        COUNT(CASE WHEN score >= 4 THEN 1 END) as high_scores,
        COUNT(CASE WHEN score <= 2 THEN 1 END) as low_scores
      FROM user_assessments
    `);

    // Estadísticas de actividades
    const [activityStats] = await pool.query(`
      SELECT 
        COUNT(*) as total_activities,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_activities,
        COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress_activities,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_activities,
        AVG(CASE WHEN status = 'completed' THEN score_percentage END) as average_completion_score
      FROM user_activities
    `);

    // Estadísticas por nivel
    const [levelStats] = await pool.query(`
      SELECT 
        l.name as level_name,
        COUNT(DISTINCT ua.user_id) as users_in_level,
        AVG(ua.score) as average_score,
        COUNT(ua.id) as total_attempts
      FROM levels l
      LEFT JOIN user_assessments ua ON l.id = ua.level_id
      GROUP BY l.id, l.name
      ORDER BY l.id
    `);

    // Actividades más populares
    const [popularActivities] = await pool.query(`
      SELECT 
        a.title,
        a.activity_type,
        l.name as level_name,
        COUNT(ua.id) as total_attempts,
        COUNT(CASE WHEN ua.status = 'completed' THEN 1 END) as completed_attempts,
        AVG(CASE WHEN ua.status = 'completed' THEN ua.score_percentage END) as average_score
      FROM activities a
      JOIN levels l ON a.level_id = l.id
      LEFT JOIN user_activities ua ON a.id = ua.activity_id
      GROUP BY a.id, a.title, a.activity_type, l.name
      ORDER BY total_attempts DESC
      LIMIT 10
    `);

    // Actividad reciente
    const [recentActivity] = await pool.query(`
      SELECT 
        'user_registration' as type,
        u.name as user_name,
        u.email,
        u.created_at as timestamp
      FROM users u
      WHERE u.created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      
      UNION ALL
      
      SELECT 
        'test_completion' as type,
        u.name as user_name,
        u.email,
        ua.taken_at as timestamp
      FROM user_assessments ua
      JOIN users u ON ua.user_id = u.id
      WHERE ua.taken_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      
      UNION ALL
      
      SELECT 
        'activity_completion' as type,
        u.name as user_name,
        u.email,
        ua.completed_at as timestamp
      FROM user_activities ua
      JOIN users u ON ua.user_id = u.id
      WHERE ua.completed_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)
      
      ORDER BY timestamp DESC
      LIMIT 20
    `);

    res.json({
      overview: {
        totalUsers: userStats[0].total_users,
        newUsersWeek: userStats[0].new_users_week,
        newUsersMonth: userStats[0].new_users_month,
        totalAssessments: testStats[0].total_assessments,
        averageTestScore: testStats[0].average_score,
        totalActivities: activityStats[0].total_activities,
        completedActivities: activityStats[0].completed_activities
      },
      testStatistics: {
        totalAssessments: testStats[0].total_assessments,
        averageScore: testStats[0].average_score,
        highScores: testStats[0].high_scores,
        lowScores: testStats[0].low_scores
      },
      activityStatistics: {
        totalActivities: activityStats[0].total_activities,
        completedActivities: activityStats[0].completed_activities,
        inProgressActivities: activityStats[0].in_progress_activities,
        pendingActivities: activityStats[0].pending_activities,
        averageCompletionScore: activityStats[0].average_completion_score
      },
      levelStatistics: levelStats,
      popularActivities: popularActivities,
      recentActivity: recentActivity
    });
  } catch (e) { next(e); }
});

// GET /api/admin/users - Lista de usuarios con estadísticas
router.get('/users', requireAdmin, async (req, res, next) => {
  try {
    const { page = 1, limit = 20, search = '', level = '' } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = '';
    let params = [];

    if (search) {
      whereClause += ' AND (u.name LIKE ? OR u.email LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    if (level) {
      whereClause += ' AND l.name = ?';
      params.push(level);
    }

    // Obtener usuarios con estadísticas
    const [users] = await pool.query(`
      SELECT 
        u.id,
        u.name,
        u.email,
        u.created_at,
        up.current_level_id,
        l.name as current_level,
        up.total_points,
        up.activities_completed,
        up.assessments_taken,
        up.last_activity_at,
        up.updated_at,
        (
          SELECT COUNT(*) 
          FROM user_assessments ua 
          WHERE ua.user_id = u.id
        ) as total_test_attempts,
        (
          SELECT AVG(score) 
          FROM user_assessments ua 
          WHERE ua.user_id = u.id
        ) as average_test_score,
        (
          SELECT COUNT(*) 
          FROM user_activities ua 
          WHERE ua.user_id = u.id AND ua.status = 'completed'
        ) as completed_activities_count,
        (
          SELECT COUNT(*) 
          FROM user_activities ua 
          WHERE ua.user_id = u.id
        ) as total_activities_assigned
      FROM users u
      LEFT JOIN user_progress up ON u.id = up.user_id
      LEFT JOIN levels l ON up.current_level_id = l.id
      WHERE 1=1 ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT ? OFFSET ?
    `, [...params, parseInt(limit), offset]);

    // Obtener total de usuarios para paginación
    const [totalUsers] = await pool.query(`
      SELECT COUNT(*) as total
      FROM users u
      LEFT JOIN user_progress up ON u.id = up.user_id
      LEFT JOIN levels l ON up.current_level_id = l.id
      WHERE 1=1 ${whereClause}
    `, params);

    // Obtener niveles disponibles para filtro
    const [levels] = await pool.query('SELECT id, name FROM levels ORDER BY id');

    res.json({
      users: users,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalUsers[0].total / limit),
        totalUsers: totalUsers[0].total,
        limit: parseInt(limit)
      },
      filters: {
        levels: levels,
        currentSearch: search,
        currentLevel: level
      }
    });
  } catch (e) { next(e); }
});

// GET /api/admin/users/:id - Detalles específicos de un usuario
router.get('/users/:id', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    // Información básica del usuario
    const [users] = await pool.query(`
      SELECT 
        u.id,
        u.name,
        u.email,
        u.created_at,
        up.current_level_id,
        l.name as current_level,
        up.total_points,
        up.activities_completed,
        up.assessments_taken,
        up.last_activity_at,
        up.updated_at
      FROM users u
      LEFT JOIN user_progress up ON u.id = up.user_id
      LEFT JOIN levels l ON up.current_level_id = l.id
      WHERE u.id = ?
    `, [id]);

    if (!users.length) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    const user = users[0];

    // Historial de tests
    const [testHistory] = await pool.query(`
      SELECT 
        ua.id,
        ua.attempt_no,
        ua.score,
        ua.total_correct,
        ua.total_questions,
        l.name as level_name,
        ua.taken_at,
        ROUND((ua.total_correct / ua.total_questions) * 100, 2) as percentage
      FROM user_assessments ua
      JOIN levels l ON ua.level_id = l.id
      WHERE ua.user_id = ?
      ORDER BY ua.taken_at DESC
    `, [id]);

    // Historial de actividades
    const [activityHistory] = await pool.query(`
      SELECT 
        ua.id as user_activity_id,
        a.title,
        a.description,
        a.activity_type,
        a.points_reward,
        l.name as level_name,
        ua.status,
        ua.correct_count,
        ua.incorrect_count,
        ua.total_questions,
        ua.score_percentage,
        ua.started_at,
        ua.completed_at
      FROM user_activities ua
      JOIN activities a ON ua.activity_id = a.id
      JOIN levels l ON a.level_id = l.id
      WHERE ua.user_id = ?
      ORDER BY ua.completed_at DESC, ua.started_at DESC
    `, [id]);

    // Estadísticas de progreso
    const [progressStats] = await pool.query(`
      SELECT 
        COUNT(*) as total_activities,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_activities,
        COUNT(CASE WHEN status = 'in_progress' THEN 1 END) as in_progress_activities,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_activities,
        AVG(CASE WHEN status = 'completed' THEN score_percentage END) as average_score,
        SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as total_completed
      FROM user_activities
      WHERE user_id = ?
    `, [id]);

    res.json({
      user: user,
      testHistory: testHistory,
      activityHistory: activityHistory,
      progressStats: progressStats[0]
    });
  } catch (e) { next(e); }
});

// POST /api/admin/users/:id/assign-activity - Asignar actividad específica a usuario
router.post('/users/:id/assign-activity', requireAdmin, async (req, res, next) => {
  try {
    const { id: userId } = req.params;
    const { activityId, userAssessmentId } = req.body;

    if (!activityId) {
      return res.status(400).json({ error: 'activityId es requerido' });
    }

    // Verificar que el usuario existe
    const [users] = await pool.query('SELECT id FROM users WHERE id = ?', [userId]);
    if (!users.length) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    // Verificar que la actividad existe
    const [activities] = await pool.query('SELECT id FROM activities WHERE id = ?', [activityId]);
    if (!activities.length) {
      return res.status(404).json({ error: 'Actividad no encontrada' });
    }

    // Obtener el user_assessment_id si no se proporciona
    let assessmentId = userAssessmentId;
    if (!assessmentId) {
      const [lastAssessment] = await pool.query(
        'SELECT id FROM user_assessments WHERE user_id=? ORDER BY attempt_no DESC, id DESC LIMIT 1',
        [userId]
      );
      
      if (lastAssessment.length) {
        assessmentId = lastAssessment[0].id;
      } else {
        return res.status(400).json({ error: 'El usuario no tiene tests completados' });
      }
    }

    // Obtener el número total de preguntas de la actividad
    const [questionCount] = await pool.query(
      'SELECT COUNT(*) as total FROM activity_questions WHERE activity_id = ?',
      [activityId]
    );

    const totalQuestions = questionCount[0].total;

    // Verificar si ya existe la asignación
    const [existing] = await pool.query(
      'SELECT id FROM user_activities WHERE user_id=? AND user_assessment_id=? AND activity_id=?',
      [userId, assessmentId, activityId]
    );

    if (existing.length) {
      return res.status(400).json({ error: 'La actividad ya está asignada a este usuario' });
    }

    // Asignar la actividad
    await pool.query(
      'INSERT INTO user_activities (user_id, user_assessment_id, activity_id, total_questions) VALUES (?, ?, ?, ?)',
      [userId, assessmentId, activityId, totalQuestions]
    );

    res.json({ 
      message: 'Actividad asignada exitosamente',
      userId: parseInt(userId),
      activityId: parseInt(activityId),
      userAssessmentId: assessmentId
    });
  } catch (e) { next(e); }
});

// DELETE /api/admin/users/:id - Eliminar usuario (opcional)
router.delete('/users/:id', requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;

    // Verificar que el usuario existe
    const [users] = await pool.query('SELECT id FROM users WHERE id = ?', [id]);
    if (!users.length) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }

    // Eliminar usuario y todos sus datos relacionados (CASCADE)
    await pool.query('DELETE FROM users WHERE id = ?', [id]);

    res.json({ 
      message: 'Usuario eliminado exitosamente',
      userId: parseInt(id)
    });
  } catch (e) { next(e); }
});

module.exports = router;
