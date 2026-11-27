'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class EventLog extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      EventLog.belongsTo(models.Propertie, {
        foreignKey: 'PropertyId',
        onDelete: 'CASCADE'
      });
    }
  }
  EventLog.init({
    event_type: DataTypes.STRING,
    timestamp: DataTypes.DATE,
    message: DataTypes.STRING,
    PropertyId: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'EventLog',
  });
  return EventLog;
};