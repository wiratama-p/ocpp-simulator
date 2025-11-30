import { ChargingStationRepository } from '../ChargingStationRepository';
import { database } from '../../database';

// Mock the database
jest.mock('../../database', () => ({
  database: {
    query: jest.fn(),
  },
}));

describe('ChargingStationRepository', () => {
  let repository: ChargingStationRepository;
  const mockQuery = database.query as jest.MockedFunction<typeof database.query>;

  beforeEach(() => {
    repository = new ChargingStationRepository();
    jest.clearAllMocks();
  });

  describe('findByChargePointId', () => {
    it('should return charging station if found', async () => {
      const mockStation = {
        id: 1,
        chargePointId: 'CP001',
        vendor: 'Test',
        model: 'Model1',
        isOnline: true,
      };

      mockQuery.mockResolvedValue({ rows: [mockStation] } as any);

      const result = await repository.findByChargePointId('CP001');

      expect(result).toEqual(mockStation);
      expect(mockQuery).toHaveBeenCalledWith(
        'SELECT * FROM charging_stations WHERE charge_point_id = $1',
        ['CP001']
      );
    });

    it('should return null if not found', async () => {
      mockQuery.mockResolvedValue({ rows: [] } as any);

      const result = await repository.findByChargePointId('UNKNOWN');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create a new charging station', async () => {
      const params = {
        chargePointId: 'CP001',
        vendor: 'TestVendor',
        model: 'TestModel',
        serialNumber: 'SN123',
      };

      const mockStation = {
        id: 1,
        ...params,
        isOnline: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockQuery.mockResolvedValue({ rows: [mockStation] } as any);

      const result = await repository.create(params);

      expect(result).toEqual(mockStation);
      expect(mockQuery).toHaveBeenCalled();
    });
  });

  describe('updateOnlineStatus', () => {
    it('should update the online status', async () => {
      mockQuery.mockResolvedValue({ rows: [] } as any);

      await repository.updateOnlineStatus('CP001', true);

      expect(mockQuery).toHaveBeenCalledWith(
        expect.stringContaining('UPDATE charging_stations'),
        [true, 'CP001']
      );
    });
  });
});

