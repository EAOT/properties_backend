'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up (queryInterface, Sequelize) {
    await queryInterface.addColumn('AdminReservedProperties', 'discount', {
      type: Sequelize.FLOAT,
      allowNull: false,
      defaultValue: 0
    });

    await queryInterface.addColumn('AdminReservedProperties', 'discountActive', {
      type: Sequelize.BOOLEAN,
      allowNull: false,
      defaultValue: false
    });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeColumn('AdminReservedProperties', 'discount');
    await queryInterface.removeColumn('AdminReservedProperties', 'discountActive');
  }
};
