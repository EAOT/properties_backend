'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.removeColumn('AdminReservedProperties', 'isAvailable');
    
    await queryInterface.addColumn('AdminReservedProperties', 'visits', {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('AdminReservedProperties', 'visits');
    
    await queryInterface.addColumn('AdminReservedProperties', 'isAvailable', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: true
    });
  }
};
